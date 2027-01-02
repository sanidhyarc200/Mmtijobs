"""
Integration tests for the critical v2 flows: auth, job lifecycle,
applications, role/ownership checks, password reset, rate limiting and the
deploy-time management commands.

Run:  cd backend && .venv/bin/python manage.py test
"""

import os
from io import StringIO
from unittest import mock

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from core.views import password_reset_signer
from domain.models import Account, AuthToken, CompanyProfile, JobApplication, JobPost

PW = "correct-horse-9"


def make_account(email, role="applicant", password=PW, **extra):
    account = Account(email=email, user_type=role, name=extra.pop("name", email), **extra)
    account.set_password(password)
    account.save()
    return account


class ApiTestCase(TestCase):
    def setUp(self):
        cache.clear()  # throttle counters live in the cache
        self.client = APIClient()

    def auth(self, account):
        token = AuthToken.issue(account)
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.raw_key}")
        return client

    def make_company(self, email="owner@acme.test", name="Acme"):
        owner = make_account(email, role="recruiter", name=name)
        company = CompanyProfile.objects.create(owner=owner, name=name, email=email)
        return owner, company


class AuthTests(ApiTestCase):
    def test_register_login_me_logout(self):
        res = self.client.post("/api/v2/auth/register/", {"email": "A@x.test", "password": PW, "name": "A"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertNotIn("password", res.json()["user"])
        self.assertEqual(Account.objects.get().email, "a@x.test")  # normalised

        res = self.client.post("/api/v2/auth/login/", {"email": "a@x.test", "password": PW}, format="json")
        self.assertEqual(res.status_code, 200)
        token = res.json()["token"]

        authed = APIClient()
        authed.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(authed.get("/api/v2/auth/me/").json()["user"]["email"], "a@x.test")
        self.assertEqual(authed.post("/api/v2/auth/logout/").status_code, 200)
        self.assertIn(authed.get("/api/v2/auth/me/").status_code, (401, 403))

    def test_wrong_password_rejected(self):
        make_account("b@x.test")
        res = self.client.post("/api/v2/auth/login/", {"email": "b@x.test", "password": "nope-nope"}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_duplicate_email_and_short_password(self):
        make_account("c@x.test")
        res = self.client.post("/api/v2/auth/register/", {"email": "c@x.test", "password": PW}, format="json")
        self.assertEqual(res.status_code, 400)
        res = self.client.post("/api/v2/auth/register/", {"email": "d@x.test", "password": "short"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_user_cannot_escalate_role_via_me(self):
        user = make_account("e@x.test")
        self.auth(user).put("/api/v2/auth/me/", {"user_type": "admin"}, format="json")
        user.refresh_from_db()
        self.assertEqual(user.user_type, "applicant")

    def test_register_company_blocks_duplicates(self):
        payload = {"name": "Co", "email": "co@x.test", "password": PW, "contact": "9999999999", "gstNumber": "gst1"}
        self.assertEqual(self.client.post("/api/v2/auth/register-company/", payload, format="json").status_code, 201)
        company = CompanyProfile.objects.get()
        self.assertEqual(company.gst_number, "GST1")
        again = dict(payload, email="other@x.test")
        self.assertEqual(self.client.post("/api/v2/auth/register-company/", again, format="json").status_code, 400)


@mock.patch.object(
    ScopedRateThrottle,
    "THROTTLE_RATES",
    {"auth": "3/min", "signup": "3/min", "password_reset": "3/min", "contact": "3/min"},
)
class ThrottleTests(ApiTestCase):
    def test_production_rates_are_configured(self):
        from django.conf import settings

        rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
        self.assertEqual(set(rates), {"auth", "signup", "password_reset", "contact"})

    def test_login_is_rate_limited(self):
        codes = [
            self.client.post("/api/v2/auth/login/", {"email": "x@x.test", "password": "bad-bad-bad"}, format="json").status_code
            for _ in range(4)
        ]
        self.assertEqual(codes[:3], [401, 401, 401])
        self.assertEqual(codes[3], 429)

    def test_browsing_is_not_rate_limited(self):
        for _ in range(6):
            self.assertEqual(self.client.get("/api/v2/jobs/").status_code, 200)


class JobLifecycleTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.owner, self.company = self.make_company()
        self.applicant = make_account("seeker@x.test")
        self.admin = make_account("admin@x.test", role="admin")

    def post_job(self, client=None, **fields):
        client = client or self.auth(self.owner)
        return client.post("/api/v2/jobs/", {"title": "Dev", **fields}, format="json")

    def test_recruiter_job_starts_pending_and_is_hidden(self):
        res = self.post_job(status="active")  # client-sent status is ignored
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()["status"], "pending")
        self.assertEqual(self.client.get("/api/v2/jobs/").json(), [])
        self.assertEqual(self.client.get(f"/api/v2/jobs/{res.json()['id']}/").status_code, 404)

    def test_only_recruiters_post(self):
        self.assertEqual(self.post_job(client=self.auth(self.applicant)).status_code, 403)
        self.assertEqual(self.post_job(client=self.client).status_code, 403)

    def test_approval_flow_and_permissions(self):
        job_id = self.post_job().json()["id"]
        url = f"/api/v2/jobs/{job_id}/status/"
        self.assertEqual(self.auth(self.owner).post(url, {"status": "active"}, format="json").status_code, 403)
        self.assertEqual(self.auth(self.applicant).post(url, {"status": "active"}, format="json").status_code, 403)
        self.assertEqual(self.auth(self.admin).post(url, {"status": "active"}, format="json").status_code, 200)
        self.assertEqual(len(self.client.get("/api/v2/jobs/").json()), 1)

    def test_recruiter_cannot_edit_other_company_job(self):
        job_id = self.post_job().json()["id"]
        other, _ = self.make_company("rival@x.test", "Rival")
        res = self.auth(other).put(f"/api/v2/jobs/{job_id}/", {"title": "Hacked"}, format="json")
        self.assertEqual(res.status_code, 403)
        res = self.auth(other).delete(f"/api/v2/jobs/{job_id}/")
        self.assertEqual(res.status_code, 403)
        self.assertEqual(JobPost.objects.get(pk=job_id).title, "Dev")

    def test_apply_once_and_owner_sees_applicants(self):
        job = JobPost.objects.create(company=self.company, posted_by=self.owner, title="Dev", status="active")
        seeker = self.auth(self.applicant)
        with mock.patch("core.emails.send_application_notification"):
            self.assertEqual(seeker.post(f"/api/v2/jobs/{job.pk}/apply/").status_code, 201)
            self.assertEqual(seeker.post(f"/api/v2/jobs/{job.pk}/apply/").status_code, 200)
        self.assertEqual(JobApplication.objects.count(), 1)

        self.assertEqual(self.auth(self.owner).get(f"/api/v2/jobs/{job.pk}/applications/").status_code, 200)
        other, _ = self.make_company("rival@x.test", "Rival")
        self.assertEqual(self.auth(other).get(f"/api/v2/jobs/{job.pk}/applications/").status_code, 403)
        self.assertEqual(self.auth(self.applicant).get(f"/api/v2/jobs/{job.pk}/applications/").status_code, 403)

    def test_cannot_apply_to_inactive_job_or_as_recruiter(self):
        job = JobPost.objects.create(company=self.company, title="Dev", status="pending")
        self.assertEqual(self.auth(self.applicant).post(f"/api/v2/jobs/{job.pk}/apply/").status_code, 404)
        job.status = "active"
        job.save()
        self.assertEqual(self.auth(self.owner).post(f"/api/v2/jobs/{job.pk}/apply/").status_code, 403)

    def test_admin_only_endpoints(self):
        for url in ("/api/v2/companies/", "/api/v2/admin/applicants/", "/api/v2/admin/stats/"):
            self.assertIn(self.client.get(url).status_code, (401, 403), url)
            self.assertEqual(self.auth(self.applicant).get(url).status_code, 403, url)
            self.assertEqual(self.auth(self.owner).get(url).status_code, 403, url)
            self.assertEqual(self.auth(self.admin).get(url).status_code, 200, url)

    def test_job_list_query_count_is_constant(self):
        for i in range(5):
            JobPost.objects.create(company=self.company, title=f"J{i}", status="active")
        with self.assertNumQueries(1):
            self.client.get("/api/v2/jobs/")


class PasswordResetTests(ApiTestCase):
    def test_reset_changes_the_login_password_and_revokes_sessions(self):
        account = make_account("reset@x.test")
        old_token = AuthToken.issue(account)
        token = password_reset_signer.sign("reset@x.test")

        res = self.client.post("/api/password-reset/confirm/", {"token": token, "newPassword": "brand-new-pass"}, format="json")
        self.assertEqual(res.status_code, 200)

        self.assertFalse(AuthToken.objects.filter(pk=old_token.pk).exists())
        bad = self.client.post("/api/v2/auth/login/", {"email": "reset@x.test", "password": PW}, format="json")
        good = self.client.post("/api/v2/auth/login/", {"email": "reset@x.test", "password": "brand-new-pass"}, format="json")
        self.assertEqual(bad.status_code, 401)
        self.assertEqual(good.status_code, 200)

    def test_bad_token_and_unknown_email(self):
        res = self.client.post("/api/password-reset/confirm/", {"token": "garbage", "newPassword": "brand-new-pass"}, format="json")
        self.assertEqual(res.status_code, 400)
        token = password_reset_signer.sign("ghost@x.test")
        res = self.client.post("/api/password-reset/confirm/", {"token": token, "newPassword": "brand-new-pass"}, format="json")
        self.assertEqual(res.status_code, 404)

    def test_request_sends_mail_for_v2_account_only(self):
        make_account("known@x.test")
        with mock.patch("core.emails.send_password_reset_email") as send:
            self.client.post("/api/password-reset/request/", {"email": "known@x.test"}, format="json")
            self.client.post("/api/password-reset/request/", {"email": "nobody@x.test"}, format="json")
        self.assertEqual(send.call_count, 1)


class HealthTests(ApiTestCase):
    def test_health_and_ready(self):
        self.assertEqual(self.client.get("/api/health/").json(), {"status": "ok"})
        self.assertEqual(self.client.get("/api/ready/").json()["database"], "ok")


class StaffSeedingTests(TestCase):
    STAFF_EMAIL = "sanidhyakoranne123@gmail.com"

    def run_migrate(self, **env):
        clean = {k: v for k, v in os.environ.items() if not k.startswith("STAFF_")}
        with mock.patch.dict(os.environ, {**clean, **env}, clear=True):
            call_command("migrate_collections", stdout=StringIO(), stderr=StringIO())

    def test_no_env_creates_nothing(self):
        self.run_migrate()
        self.assertFalse(Account.objects.filter(email=self.STAFF_EMAIL).exists())

    def test_existing_password_survives_redeploy(self):
        make_account(self.STAFF_EMAIL, role="admin", password="rotated-secret-1")
        self.run_migrate()
        self.run_migrate(STAFF_SHARED_PASSWORD="env-value-123")
        self.assertTrue(Account.objects.get(email=self.STAFF_EMAIL).check_password("rotated-secret-1"))

    def test_explicit_reset_flag_applies_env_password(self):
        make_account(self.STAFF_EMAIL, role="admin", password="rotated-secret-1")
        self.run_migrate(STAFF_SHARED_PASSWORD="env-value-123", STAFF_RESET_PASSWORDS="true")
        self.assertTrue(Account.objects.get(email=self.STAFF_EMAIL).check_password("env-value-123"))

    def test_env_creates_missing_accounts(self):
        self.run_migrate(STAFF_SHARED_PASSWORD="env-value-123")
        self.assertEqual(Account.objects.filter(user_type__in=["admin", "hr", "hr_manager", "hr_recruiter"]).count(), 4)


class PurgeCompanyTests(TestCase):
    def test_dry_run_then_delete(self):
        owner = make_account("info@itechlife.test", role="recruiter", name="iTech Life")
        company = CompanyProfile.objects.create(owner=owner, name="iTech Life", email="info@itechlife.test")
        JobPost.objects.create(company=company, title="T")
        keeper = make_account("hr@keep.test", role="recruiter", name="Keep Co")
        CompanyProfile.objects.create(owner=keeper, name="Keep Co", email="hr@keep.test")

        call_command("purge_company", "itech", stdout=StringIO())
        self.assertEqual(CompanyProfile.objects.count(), 2)  # dry run

        call_command("purge_company", "itech", "--yes", stdout=StringIO())
        self.assertEqual(list(CompanyProfile.objects.values_list("name", flat=True)), ["Keep Co"])
        self.assertFalse(Account.objects.filter(email="info@itechlife.test").exists())
        self.assertEqual(JobPost.objects.count(), 0)


class TokenSecurityTests(ApiTestCase):
    def test_token_stored_hashed_and_digest_not_replayable(self):
        account = make_account("tok@x.test")
        token = AuthToken.issue(account)
        self.assertNotEqual(token.key, token.raw_key)
        ok = APIClient()
        ok.credentials(HTTP_AUTHORIZATION=f"Bearer {token.raw_key}")
        self.assertEqual(ok.get("/api/v2/auth/me/").status_code, 200)
        stolen = APIClient()
        stolen.credentials(HTTP_AUTHORIZATION=f"Bearer {token.key}")  # DB value
        self.assertIn(stolen.get("/api/v2/auth/me/").status_code, (401, 403))

    def test_expired_token_rejected(self):
        from datetime import timedelta

        from django.utils import timezone

        account = make_account("old@x.test")
        token = AuthToken.issue(account)
        AuthToken.objects.filter(pk=token.pk).update(created_at=timezone.now() - timedelta(days=31))
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.raw_key}")
        self.assertIn(client.get("/api/v2/auth/me/").status_code, (401, 403))
        self.assertFalse(AuthToken.objects.filter(pk=token.pk).exists())

    def test_password_hash_upgrades_to_argon2_on_login(self):
        from django.contrib.auth.hashers import make_password

        account = make_account("up@x.test")
        Account.objects.filter(pk=account.pk).update(password_hash=make_password(PW, hasher="pbkdf2_sha256"))
        self.client.post("/api/v2/auth/login/", {"email": "up@x.test", "password": PW}, format="json")
        self.assertTrue(Account.objects.get(pk=account.pk).password_hash.startswith("argon2"))


class PaginationTests(ApiTestCase):
    def test_plain_array_by_default_and_envelope_with_limit(self):
        owner, company = self.make_company()
        for i in range(5):
            JobPost.objects.create(company=company, title=f"J{i}", status="active")
        self.assertEqual(len(self.client.get("/api/v2/jobs/").json()), 5)
        page = self.client.get("/api/v2/jobs/?limit=2&offset=2").json()
        self.assertEqual((page["count"], len(page["results"]), page["next_offset"]), (5, 2, 4))
        self.assertIsNone(self.client.get("/api/v2/jobs/?limit=2&offset=4").json()["next_offset"])
