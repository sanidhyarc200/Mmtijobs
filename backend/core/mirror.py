"""
Server-side mirroring of v2 actions into the legacy collections.

The dashboards still read the legacy collections. Previously only the
browser copied changes across, so a failed/blocked browser sync meant HR
never saw an application. Now the server does it itself for the actions
that matter most. Each function is idempotent and never raises.
"""

import logging

from django.utils import timezone

from .models import Application, Job

logger = logging.getLogger(__name__)

PROFILE_FIELDS = (
    "degree", "passout", "experience", "skills", "techstack", "location",
    "currentSalary", "lastSalary", "noticePeriod", "description",
)


def _legacy_job(job_post):
    """The legacy Job row for a v2 JobPost (matched by id or v2Id)."""
    ids = {job_post.client_id, job_post.pk}
    for row in Job.objects.all():
        data = row.data or {}
        if data.get("id") in ids or data.get("v2Id") == job_post.pk:
            return row
    return None


def mirror_application(job_post, account):
    try:
        legacy_job = _legacy_job(job_post)
        job_id = (legacy_job.data.get("id") if legacy_job else None) or job_post.client_id or job_post.pk
        user_id = account.client_id or f"v2-{account.id}"
        email = (account.email or "").lower()
        for row in Application.objects.filter(job_client_id=job_id) if isinstance(job_id, int) else Application.objects.all():
            data = row.data or {}
            if str(data.get("jobId")) == str(job_id) and (
                str(data.get("userId")) == str(user_id) or (data.get("applicantEmail") or "").lower() == email
            ):
                return  # the browser already recorded it
        profile = account.profile or {}
        record = {
            "jobId": job_id,
            "userId": user_id,
            "jobTitle": job_post.title,
            "company": job_post.company.name if job_post.company_id else "",
            "applicantName": account.name or account.email,
            "applicantEmail": account.email,
            "applicantContact": account.contact,
            "applicantProfile": {k: profile.get(k) for k in PROFILE_FIELDS if profile.get(k) not in (None, "")},
            "appliedDate": timezone.now().isoformat(),
            "status": "Applied",
        }
        top = Application.objects.order_by("-order_index").values_list("order_index", flat=True).first() or 0
        Application.objects.create(
            order_index=top + 1,
            data=record,
            job_client_id=job_id if isinstance(job_id, int) else None,
            user_client_id=user_id if isinstance(user_id, int) else None,
            status="Applied",
        )
    except Exception:
        logger.exception("could not mirror application for job %s", job_post.pk)


def mirror_job_status(job_post):
    try:
        row = _legacy_job(job_post)
        if row is None or (row.data or {}).get("status") == job_post.status:
            return
        row.data = {**row.data, "status": job_post.status}
        row.status = job_post.status
        row.save(update_fields=["data", "status", "updated_at"])
    except Exception:
        logger.exception("could not mirror status for job %s", job_post.pk)
