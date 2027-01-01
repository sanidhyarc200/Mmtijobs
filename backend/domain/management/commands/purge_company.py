"""
Erase a company completely so HR can register it again from scratch.

Registration is blocked while any of these still exist for the company:
its CompanyProfile (unique email / GST), or its recruiter Account (unique
email / mobile). This command removes them plus everything hanging off
them, in both the v2 relational tables and the legacy v1 mirror tables.

SAFE BY DEFAULT: without --yes it only prints what it WOULD delete.

    # preview (matches name OR email, case-insensitive substring)
    python manage.py purge_company itech

    # several patterns at once
    python manage.py purge_company itech "i tech" i-tech

    # actually delete
    python manage.py purge_company itech --yes
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from core.models import Application as LegacyApplication
from core.models import Company as LegacyCompany
from core.models import Job as LegacyJob
from core.models import KeyValueEntry
from core.models import Person as LegacyPerson
from domain.models import Account, CompanyProfile, JobApplication, JobPost


def _matches(text, patterns):
    text = (text or "").lower()
    return any(p in text for p in patterns)


class Command(BaseCommand):
    help = "Delete a company (and its recruiter account, jobs, applications) by name/email pattern."

    def add_arguments(self, parser):
        parser.add_argument("patterns", nargs="+", help="Case-insensitive substrings of company name or email.")
        parser.add_argument("--yes", action="store_true", help="Actually delete (default is a dry run).")

    def handle(self, *args, patterns, yes, **options):
        patterns = [p.strip().lower() for p in patterns if p.strip()]
        if not patterns or any(len(p) < 3 for p in patterns):
            raise CommandError("Each pattern must be at least 3 characters (protects against wiping everything).")

        # ---- v2 relational tables -------------------------------------------
        company_q = Q()
        for p in patterns:
            company_q |= Q(name__icontains=p) | Q(email__icontains=p)
        companies = list(CompanyProfile.objects.filter(company_q).select_related("owner"))

        account_q = Q(user_type="recruiter") & (
            Q(pk__in=[c.owner_id for c in companies if c.owner_id])
            | Q(email__in=[c.email for c in companies])
            | Q(pk__in=Account.objects.filter(
                Q(*[Q(name__icontains=p) | Q(email__icontains=p) for p in patterns], _connector=Q.OR),
                user_type="recruiter",
            ).values("pk"))
        )
        accounts = list(Account.objects.filter(account_q))

        jobs = JobPost.objects.filter(Q(company__in=companies) | Q(posted_by__in=accounts)).distinct()
        applications = JobApplication.objects.filter(job__in=jobs)

        # ---- legacy v1 mirror tables (JSON payloads) -------------------------
        company_names = {c.name.lower() for c in companies}
        company_emails = {c.email.lower() for c in companies} | {a.email.lower() for a in accounts}

        def legacy_company_match(data):
            return (
                _matches(data.get("name"), patterns)
                or _matches(data.get("email"), patterns)
                or (data.get("email") or "").lower() in company_emails
            )

        legacy_companies = [c for c in LegacyCompany.objects.all() if legacy_company_match(c.data)]
        legacy_people = [
            p for p in LegacyPerson.objects.all()
            if (p.data.get("userType") == "recruiter")
            and (legacy_company_match(p.data) or _matches(p.data.get("company"), patterns))
        ]
        names = company_names | {(c.data.get("name") or "").lower() for c in legacy_companies}
        names.discard("")
        legacy_jobs = [
            j for j in LegacyJob.objects.all()
            if (j.data.get("company") or "").lower() in names
            or _matches(j.data.get("company"), patterns)
            or (j.data.get("companyEmail") or "").lower() in company_emails
        ]
        legacy_job_ids = {j.data.get("id") for j in legacy_jobs} | {j.data.get("v2Id") for j in legacy_jobs}
        legacy_job_ids.discard(None)
        legacy_apps = [
            a for a in LegacyApplication.objects.all()
            if a.data.get("jobId") in legacy_job_ids
            or (a.data.get("company") or "").lower() in names
        ]
        kv_company = KeyValueEntry.objects.filter(key="registeredCompany").first()
        kv_hit = bool(kv_company and isinstance(kv_company.value, dict) and legacy_company_match(kv_company.value))

        # ---- report ----------------------------------------------------------
        self.stdout.write(self.style.MIGRATE_HEADING(f"Patterns: {patterns}"))
        self.stdout.write("v2 companies:")
        for c in companies:
            self.stdout.write(f"  - #{c.pk} {c.name} <{c.email}> mobile={c.contact or '-'} gst={c.gst_number or '-'}")
        self.stdout.write("v2 recruiter accounts:")
        for a in accounts:
            self.stdout.write(f"  - #{a.pk} {a.name} <{a.email}> mobile={a.contact or '-'}")
        self.stdout.write(f"v2 jobs: {jobs.count()}   v2 applications: {applications.count()}")
        self.stdout.write("legacy companies: " + ", ".join(f"{c.data.get('name')} <{c.data.get('email')}>" for c in legacy_companies))
        self.stdout.write(f"legacy recruiter users: {len(legacy_people)}   legacy jobs: {len(legacy_jobs)}   "
                          f"legacy applications: {len(legacy_apps)}   registeredCompany kv: {kv_hit}")

        if not (companies or accounts or legacy_companies or legacy_people or legacy_jobs):
            self.stdout.write(self.style.WARNING("Nothing matched."))
            return
        if not yes:
            self.stdout.write(self.style.WARNING("Dry run — nothing deleted. Re-run with --yes to delete the above."))
            return

        with transaction.atomic():
            applications.delete()
            jobs.delete()
            CompanyProfile.objects.filter(pk__in=[c.pk for c in companies]).delete()
            Account.objects.filter(pk__in=[a.pk for a in accounts]).delete()  # cascades tokens/saved jobs
            LegacyApplication.objects.filter(pk__in=[a.pk for a in legacy_apps]).delete()
            LegacyJob.objects.filter(pk__in=[j.pk for j in legacy_jobs]).delete()
            LegacyCompany.objects.filter(pk__in=[c.pk for c in legacy_companies]).delete()
            LegacyPerson.objects.filter(pk__in=[p.pk for p in legacy_people]).delete()
            if kv_hit:
                kv_company.delete()
        self.stdout.write(self.style.SUCCESS("Deleted. The company can now be registered again."))
