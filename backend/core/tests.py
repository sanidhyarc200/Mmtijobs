"""
Tests for the legacy-collection sync layer: who can read and write what.

Run:  cd backend && .venv/bin/python manage.py test
"""

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from core.models import Application, Company, Job, KeyValueEntry, Person
from domain.models import Account, AuthToken, CompanyProfile

PW = "correct-horse-9"


def account(email, role, **kw):
    a = Account(email=email, user_type=role, name=kw.pop("name", email), **kw)
    a.set_password(PW)
    a.save()
    return a


def client_for(acct=None):
    c = APIClient()
    if acct is not None:
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {AuthToken.issue(acct).raw_key}")
    return c


class SyncAccessTests(TestCase):
    def setUp(self):
        cache.clear()
        self.seeker = account("seeker@x.test", "applicant", client_id=111)
        self.other_seeker = account("other@x.test", "applicant", client_id=222)
        self.recruiter = account("hr@acme.test", "recruiter", name="Acme")
        CompanyProfile.objects.create(owner=self.recruiter, name="Acme", email="hr@acme.test")
        self.rival = account("hr@rival.test", "recruiter", name="Rival")
        CompanyProfile.objects.create(owner=self.rival, name="Rival", email="hr@rival.test")
        self.admin = account("admin@x.test", "admin")

        Person.objects.create(data={"id": 111, "email": "seeker@x.test", "userType": "applicant", "password": "plain"}, client_id=111, email="seeker@x.test")
        Person.objects.create(data={"id": 222, "email": "other@x.test", "userType": "applicant"}, client_id=222, email="other@x.test")
        Job.objects.create(data={"id": 1, "title": "Dev", "company": "Acme", "companyEmail": "hr@acme.test", "status": "active"}, client_id=1, order_index=0)
        Job.objects.create(data={"id": 2, "title": "Ops", "company": "Rival", "companyEmail": "hr@rival.test", "status": "active"}, client_id=2, order_index=1)
        Application.objects.create(data={"jobId": 1, "userId": 111, "applicantEmail": "seeker@x.test", "company": "Acme", "status": "Applied"}, job_client_id=1, user_client_id=111, order_index=0)
        Application.objects.create(data={"jobId": 2, "userId": 222, "applicantEmail": "other@x.test", "company": "Rival", "status": "Applied"}, job_client_id=2, user_client_id=222, order_index=1)
        Company.objects.create(data={"name": "Acme", "email": "hr@acme.test", "password": "plain"}, name="Acme", email="hr@acme.test")

    def snapshot(self, acct=None):
        return client_for(acct).get("/api/bootstrap/").json()["collections"]

    def sync(self, key, acct, upsert=(), delete=()):
        return client_for(acct).post(f"/api/collections/{key}/sync/", {"upsert": list(upsert), "delete": list(delete)}, format="json")

    # ---- reads -------------------------------------------------------------
    def test_anonymous_sees_public_listings_only(self):
        snap = self.snapshot()
        self.assertEqual(len(snap["jobs"]), 2)
        self.assertEqual(snap["users"], [])
        self.assertEqual(snap["jobApplications"], [])
        self.assertNotIn("password", snap["registeredCompanies"][0])

    def test_applicant_sees_only_own_data(self):
        snap = self.snapshot(self.seeker)
        self.assertEqual([u["email"] for u in snap["users"]], ["seeker@x.test"])
        self.assertNotIn("password", snap["users"][0])
        self.assertEqual([a["jobId"] for a in snap["jobApplications"]], [1])

    def test_recruiter_sees_own_applicants_only(self):
        snap = self.snapshot(self.recruiter)
        self.assertEqual([a["jobId"] for a in snap["jobApplications"]], [1])
        self.assertEqual({u["email"] for u in snap["users"]}, {"seeker@x.test"})

    def test_staff_sees_everything(self):
        snap = self.snapshot(self.admin)
        self.assertEqual(len(snap["users"]), 2)
        self.assertEqual(len(snap["jobApplications"]), 2)

    def test_legacy_browsable_endpoints_are_staff_only(self):
        for url in ("/api/users/", "/api/applications/"):
            self.assertIn(client_for().get(url).status_code, (401, 403))
            self.assertIn(client_for(self.seeker).get(url).status_code, (401, 403))
            self.assertEqual(client_for(self.admin).get(url).status_code, 200)

    # ---- writes ------------------------------------------------------------
    def test_anonymous_cannot_write(self):
        self.assertEqual(client_for().put("/api/collections/jobs/", [], format="json").status_code, 401)
        self.assertEqual(self.sync("jobs", None, upsert=[{"id": 9, "title": "x"}]).status_code, 401)
        self.assertEqual(Job.objects.count(), 2)

    def test_legacy_put_never_deletes(self):
        res = client_for(self.admin).put("/api/collections/jobs/", [], format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Job.objects.count(), 2)

    def test_concurrent_applications_are_both_kept(self):
        # Each applicant's browser only knows its own applications.
        self.sync("jobApplications", self.seeker, upsert=[{"jobId": 2, "userId": 111, "applicantEmail": "seeker@x.test", "status": "Hired"}])
        self.sync("jobApplications", self.other_seeker, upsert=[{"jobId": 1, "userId": 222, "applicantEmail": "other@x.test"}])
        self.assertEqual(Application.objects.count(), 4)
        mine = Application.objects.get(job_client_id=2, user_client_id=111)
        self.assertEqual(mine.data["status"], "Applied")  # can't self-hire

    def test_applicant_cannot_touch_others(self):
        res = self.sync("users", self.seeker, upsert=[{"id": 222, "email": "other@x.test", "name": "hacked"}])
        self.assertEqual(res.json()["rejected"], 1)
        res = self.sync("jobApplications", self.seeker, delete=["2|222"])
        self.assertEqual(res.json()["rejected"], 1)
        self.assertEqual(Application.objects.count(), 2)

    def test_user_cannot_escalate_role_or_store_password(self):
        self.sync("users", self.seeker, upsert=[{"id": 111, "email": "seeker@x.test", "userType": "admin", "password": "x", "name": "S"}])
        data = Person.objects.get(client_id=111).data
        self.assertEqual(data["userType"], "applicant")
        self.assertNotIn("password", data)
        self.assertEqual(data["name"], "S")

    def test_recruiter_job_rules(self):
        res = self.sync("jobs", self.recruiter, upsert=[
            {"id": 3, "title": "New", "company": "Acme", "companyEmail": "hr@acme.test", "status": "active"},
            {"id": 2, "title": "Stolen", "company": "Rival", "companyEmail": "hr@rival.test"},
        ])
        self.assertEqual(res.json()["created"], 1)
        self.assertEqual(res.json()["rejected"], 1)
        self.assertEqual(Job.objects.get(client_id=3).data["status"], "pending")
        self.assertEqual(Job.objects.get(client_id=2).data["title"], "Ops")
        # can delete own job, not a rival's
        res = self.sync("jobs", self.recruiter, delete=["id:3", "id:2"])
        self.assertEqual((res.json()["deleted"], res.json()["rejected"]), (1, 1))

    def test_staff_can_change_status_and_delete_but_not_bulk_wipe(self):
        self.sync("jobs", self.admin, upsert=[{"id": 1, "title": "Dev", "company": "Acme", "status": "inactive"}])
        self.assertEqual(Job.objects.get(client_id=1).data["status"], "inactive")
        for i in range(30):
            Job.objects.create(data={"id": 100 + i, "title": "t"}, client_id=100 + i)
        res = self.sync("jobs", self.admin, delete=[f"id:{100 + i}" for i in range(30)])
        self.assertEqual(res.status_code, 409)
        self.assertEqual(Job.objects.count(), 32)

    def test_seeded_demo_records_are_not_resurrected(self):
        res = self.sync("jobs", self.recruiter, upsert=[{"id": 950999, "title": "Demo", "company": "Acme", "companyEmail": "hr@acme.test", "__seeded": True}])
        self.assertEqual(res.json()["rejected"], 1)

    def test_kv_rules(self):
        c = client_for(self.seeker)
        self.assertEqual(c.post("/api/collections/customJobTitles/sync/", {"value": ["Chef"]}, format="json").status_code, 200)
        KeyValueEntry.objects.filter(key="customJobTitles").update(value=["Chef", "Baker"])
        c.post("/api/collections/customJobTitles/sync/", {"value": []}, format="json")
        self.assertEqual(KeyValueEntry.objects.get(key="customJobTitles").value, ["Chef", "Baker"])
        res = c.post("/api/collections/registeredCompany/sync/", {"value": {"email": "hr@acme.test"}}, format="json")
        self.assertEqual(res.status_code, 403)
        res = client_for(self.recruiter).post("/api/collections/registeredCompany/sync/", {"value": {"email": "hr@acme.test", "password": "p"}}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertNotIn("password", KeyValueEntry.objects.get(key="registeredCompany").value)


class ServerMirrorTests(TestCase):
    def setUp(self):
        cache.clear()
        from domain.models import JobPost

        self.owner = account("hr@acme.test", "recruiter", name="Acme")
        self.company = CompanyProfile.objects.create(owner=self.owner, name="Acme", email="hr@acme.test")
        self.job = JobPost.objects.create(company=self.company, title="Dev", status="pending", client_id=77)
        Job.objects.create(data={"id": 77, "title": "Dev", "company": "Acme", "status": "pending"}, client_id=77)
        self.seeker = account("s@x.test", "applicant", client_id=501, name="Sam")
        self.admin = account("admin@x.test", "admin")

    def test_approval_and_application_reach_legacy_tables_without_browser_sync(self):
        from unittest import mock

        client_for(self.admin).post(f"/api/v2/jobs/{self.job.pk}/status/", {"status": "active"}, format="json")
        self.assertEqual(Job.objects.get(client_id=77).data["status"], "active")
        with mock.patch("core.emails.send_application_notification"):
            client_for(self.seeker).post(f"/api/v2/jobs/{self.job.pk}/apply/")
            client_for(self.seeker).post(f"/api/v2/jobs/{self.job.pk}/apply/")
        rows = [a.data for a in Application.objects.all()]
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]["jobId"], rows[0]["userId"], rows[0]["applicantName"]), (77, 501, "Sam"))
        # the browser's own mirror of the same application doesn't duplicate it
        client_for(self.seeker).post("/api/collections/jobApplications/sync/", {"upsert": [{"jobId": 77, "userId": 501, "applicantEmail": "s@x.test"}]}, format="json")
        self.assertEqual(Application.objects.count(), 1)
