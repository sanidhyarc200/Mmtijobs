"""
Who may read / write which legacy-collection records.

The frontend still keeps its data in localStorage collections that are
mirrored to the server (see core.sync). This module decides, per request:

* READ scope  — what a visitor receives from /api/bootstrap/:
    - jobs, companies, dropdown lists ........ everyone (public listings)
    - users .................................. staff: all; others: self
                                               (+ recruiters: their applicants)
    - jobApplications ........................ staff: all; applicant: own;
                                               recruiter: those for own jobs
    - applicants / savedJobs (legacy) ........ staff only
* WRITE rules — what a signed-in account may create / change / delete.
  Anonymous visitors can't write at all. Nobody except staff can touch
  records that aren't theirs, change a job's approval status, change an
  application's status, or change their own role.

Identity comes from the v2 Bearer token (domain.auth).
"""

from dataclasses import dataclass, field

from rest_framework import exceptions

from domain.auth import STAFF_ROLES, AccountTokenAuthentication
from domain.models import CompanyProfile

SECRET_FIELDS = {"password", "confirmPassword", "confirm_password", "newPassword"}


class OptionalAccountTokenAuthentication(AccountTokenAuthentication):
    """Like AccountTokenAuthentication, but a bad/expired token is treated as
    anonymous instead of failing the request (public reads keep working)."""

    def authenticate(self, request):
        try:
            return super().authenticate(request)
        except exceptions.AuthenticationFailed:
            return None


def _low(value):
    return str(value or "").strip().lower()


def _sid(value):
    return "" if value is None else str(value).strip()


@dataclass
class Identity:
    account: object = None
    role: str = ""
    email: str = ""
    ids: set = field(default_factory=set)
    company_names: set = field(default_factory=set)
    company_emails: set = field(default_factory=set)

    @property
    def is_authenticated(self):
        return self.account is not None

    @property
    def is_staff(self):
        return self.role in STAFF_ROLES

    # ---- ownership predicates on raw legacy records ------------------------
    def owns_user(self, rec):
        return bool(rec) and (
            (self.email and _low(rec.get("email")) == self.email)
            or _sid(rec.get("id")) in self.ids
        )

    def owns_job(self, rec):
        if not rec or self.role != "recruiter":
            return False
        return (
            _low(rec.get("companyEmail")) in self.company_emails
            or _low(rec.get("posterEmail")) in self.company_emails
            or _sid(rec.get("postedBy")) in self.ids
            or (_low(rec.get("company")) and _low(rec.get("company")) in self.company_names)
        )

    def owns_application(self, rec):
        return bool(rec) and self.role == "applicant" and (
            _sid(rec.get("userId")) in self.ids
            or (self.email and _low(rec.get("applicantEmail")) == self.email)
        )

    def owns_company(self, rec):
        return bool(rec) and self.role == "recruiter" and _low(rec.get("email")) in self.company_emails


def identity_for(request):
    account = getattr(request, "user", None)
    if account is None or not getattr(account, "user_type", None):
        return Identity()
    ident = Identity(account=account, role=account.user_type, email=_low(account.email))
    ident.ids = {s for s in (_sid(account.client_id), _sid(account.id), f"v2-{account.id}") if s}
    ident.company_emails = {ident.email}
    if account.user_type == "recruiter":
        if account.name:
            ident.company_names.add(_low(account.name))
        for company in CompanyProfile.objects.filter(owner=account):
            ident.company_names.add(_low(company.name))
            ident.company_emails.add(_low(company.email))
            if company.client_id is not None:
                ident.ids.add(_sid(company.client_id))
    ident.company_names.discard("")
    ident.company_emails.discard("")
    return ident


def strip_secrets(value):
    if isinstance(value, dict):
        return {k: strip_secrets(v) for k, v in value.items() if k not in SECRET_FIELDS}
    if isinstance(value, list):
        return [strip_secrets(v) for v in value]
    return value


# ---------------------------------------------------------------------------
# Record identity (must match src/data/apiStore.js recordKey)
# ---------------------------------------------------------------------------

def record_key(collection, rec):
    if not isinstance(rec, dict):
        return None
    if collection == "users":
        if rec.get("id") not in (None, ""):
            return f"id:{_sid(rec.get('id'))}"
        return f"email:{_low(rec.get('email'))}" if rec.get("email") else None
    if collection == "jobs":
        return f"id:{_sid(rec.get('id'))}" if rec.get("id") not in (None, "") else None
    if collection == "jobApplications":
        if rec.get("jobId") in (None, "") or rec.get("userId") in (None, ""):
            return None
        return f"{_sid(rec.get('jobId'))}|{_sid(rec.get('userId'))}"
    if collection == "registeredCompanies":
        if rec.get("email"):
            return f"email:{_low(rec.get('email'))}"
        return f"name:{_low(rec.get('name'))}" if rec.get("name") else None
    return None


# ---------------------------------------------------------------------------
# Read scope
# ---------------------------------------------------------------------------

PUBLIC_COLLECTIONS = {"jobs", "registeredCompanies"}
PUBLIC_KV = {"registeredCompany", "customJobTitles", "customQualifications"}
STAFF_ONLY_KV = {"applicants", "savedJobs"}


def visible_records(collection, records, ident, all_collections=None):
    """Filter a collection's records down to what `ident` may read."""
    if collection in PUBLIC_COLLECTIONS or ident.is_staff:
        return records
    if not ident.is_authenticated:
        return []

    if collection == "jobApplications":
        if ident.role == "applicant":
            return [r for r in records if ident.owns_application(r)]
        if ident.role == "recruiter":
            jobs = (all_collections or {}).get("jobs", [])
            own_job_ids = {_sid(j.get("id")) for j in jobs if ident.owns_job(j)}
            own_job_ids |= {_sid(j.get("v2Id")) for j in jobs if ident.owns_job(j) and j.get("v2Id")}
            return [
                r for r in records
                if _sid(r.get("jobId")) in own_job_ids
                or (_low(r.get("company")) and _low(r.get("company")) in ident.company_names)
            ]
        return []

    if collection == "users":
        mine = [r for r in records if ident.owns_user(r)]
        if ident.role != "recruiter":
            return mine
        apps = visible_records("jobApplications", (all_collections or {}).get("jobApplications", []), ident, all_collections)
        applicant_ids = {_sid(a.get("userId")) for a in apps}
        applicant_emails = {_low(a.get("applicantEmail")) for a in apps if a.get("applicantEmail")}
        seen = {id(r) for r in mine}
        extra = [
            r for r in records
            if id(r) not in seen
            and (_sid(r.get("id")) in applicant_ids or _low(r.get("email")) in applicant_emails)
        ]
        return mine + extra

    return []


def visible_kv(key, value, ident):
    if key in PUBLIC_KV or ident.is_staff:
        return value
    if key in STAFF_ONLY_KV:
        return [] if isinstance(value, list) or value is None else None
    return None


# ---------------------------------------------------------------------------
# Write rules
# ---------------------------------------------------------------------------

def authorize_upsert(collection, rec, existing, ident):
    """
    Return the record to store (possibly with protected fields pinned), or
    None if this account may not write it.
    """
    if ident.is_staff:
        return rec

    if collection == "users":
        if not ident.owns_user(rec) or (existing is not None and not ident.owns_user(existing)):
            return None
        pinned = dict(rec)
        # Nobody can change their own role through the sync layer.
        pinned["userType"] = (existing or {}).get("userType") or ident.role
        return pinned

    if collection == "jobs":
        if not ident.owns_job(rec) or (existing is not None and not ident.owns_job(existing)):
            return None
        pinned = dict(rec)
        # Approval status is controlled by admins / HR managers only.
        pinned["status"] = (existing or {}).get("status") or "pending"
        return pinned

    if collection == "jobApplications":
        if not ident.owns_application(rec) or (existing is not None and not ident.owns_application(existing)):
            return None
        pinned = dict(rec)
        pinned["status"] = (existing or {}).get("status") or "Applied"
        return pinned

    if collection == "registeredCompanies":
        if not ident.owns_company(rec) or (existing is not None and not ident.owns_company(existing)):
            return None
        return rec

    return None


def authorize_delete(collection, existing, ident):
    if ident.is_staff:
        return True
    if collection == "jobs":
        return ident.owns_job(existing)
    if collection == "jobApplications":
        return ident.owns_application(existing)
    return False


def authorize_kv(key, new_value, old_value, ident):
    """Return the value to store for a key-value entry, or None to refuse."""
    if ident.is_staff:
        return new_value
    if key == "registeredCompany":
        if isinstance(new_value, dict) and ident.owns_company(new_value) and (
            not isinstance(old_value, dict) or not old_value or ident.owns_company(old_value)
        ):
            return new_value
        return None
    if key in ("customJobTitles", "customQualifications"):
        # Signed-in users may add options, never remove other people's.
        old = [v for v in (old_value or []) if isinstance(v, str)]
        new = [v for v in (new_value or []) if isinstance(v, str)]
        merged = old + [v for v in new if v not in old]
        return merged[:500]
    return None
