import logging

from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from rest_framework import viewsets
from rest_framework.decorators import api_view, throttle_scope
from rest_framework.response import Response

from . import sync
from .models import Application, Company, Job, KeyValueEntry, Person

logger = logging.getLogger(__name__)

password_reset_signer = TimestampSigner(salt="mmtjobs-password-reset")
PASSWORD_RESET_MAX_AGE = 60 * 60  # 1 hour
from .serializers import (
    ApplicationSerializer,
    CompanySerializer,
    JobSerializer,
    PersonSerializer,
)


@api_view(["GET"])
def health(request):
    return Response({"status": "ok"})


@api_view(["GET"])
def ready(request):
    """Readiness: the app can reach its database (for uptime monitors)."""
    from django.db import connection

    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:
        logger.exception("readiness check failed")
        return Response({"status": "unavailable", "database": "down"}, status=503)
    return Response({"status": "ready", "database": "ok"})


@api_view(["GET"])
def warm(request):
    """Keep-alive target: wakes this dyno AND the Neon database."""
    return Response({"status": "warm", "jobs": Job.objects.count()})


@api_view(["POST"])
@throttle_scope("contact")
def contact_enquiry(request):
    """Contact Us / request-a-callback form → emails the MMTI team."""
    data = request.data or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    if not name or not email:
        return Response({"error": "Name and email are required."}, status=400)

    from .emails import send_contact_enquiry

    sent = send_contact_enquiry(data)
    # Even if delivery hiccups, acknowledge the user; the error is logged.
    return Response({"ok": True, "delivered": sent})


@api_view(["GET"])
def bootstrap(request):
    """Everything the frontend needs to hydrate localStorage in one call."""
    return Response(sync.full_snapshot())


@api_view(["GET", "PUT"])
def collection(request, key):
    """
    GET  /api/collections/<key>/  -> current value
    PUT  /api/collections/<key>/  -> replace value with request body
    """
    if key not in sync.SYNCABLE_KEYS:
        return Response({"error": f"unknown collection '{key}'"}, status=404)

    if request.method == "GET":
        if key in sync.COLLECTIONS:
            return Response(sync.collection_payload(key))
        entry = sync.KeyValueEntry.objects.filter(key=key).first()
        value = entry.value if entry else None
        if key == "registeredCompany":
            value = sync._redact(value)
        return Response(value)

    try:
        if key in sync.COLLECTIONS:
            count = sync.replace_collection(key, request.data)
            return Response({"ok": True, "count": count})
        sync.set_kv(key, request.data)
        return Response({"ok": True})
    except ValueError as exc:
        return Response({"error": str(exc)}, status=400)


@api_view(["POST"])
@throttle_scope("password_reset")
def password_reset_request(request):
    """Send a reset link if the email belongs to a user or company."""
    email = (request.data.get("email") or "").strip()
    if not email:
        return Response({"error": "email required"}, status=400)

    from domain.models import Account

    known = (
        Account.objects.filter(email__iexact=email, is_active=True).exists()
        or Person.objects.filter(email__iexact=email).exists()
        or Company.objects.filter(email__iexact=email).exists()
    )
    if known:
        from .emails import send_password_reset_email

        token = password_reset_signer.sign(email.lower())
        send_password_reset_email(email, token)

    # Same response either way, so the endpoint can't be used to
    # discover which emails are registered.
    return Response({"ok": True})


@api_view(["POST"])
@throttle_scope("password_reset")
def password_reset_confirm(request):
    token = request.data.get("token") or ""
    new_password = request.data.get("newPassword") or ""
    if len(new_password) < 8:
        return Response({"error": "Password must be at least 8 characters."}, status=400)

    try:
        email = password_reset_signer.unsign(token, max_age=PASSWORD_RESET_MAX_AGE)
    except SignatureExpired:
        return Response({"error": "This reset link has expired. Please request a new one."}, status=400)
    except BadSignature:
        return Response({"error": "Invalid reset link."}, status=400)

    # Login is served by the v2 API (hashed passwords), so that is the
    # password that must change. Legacy plaintext copies are no longer
    # written anywhere.
    from domain.models import Account, AuthToken

    accounts = list(Account.objects.filter(email__iexact=email, is_active=True))
    if not accounts:
        return Response({"error": "No account found for this email."}, status=404)
    for account in accounts:
        account.set_password(new_password)
        account.save(update_fields=["password_hash", "updated_at"])
        # Sign out every existing session for this account.
        AuthToken.objects.filter(account=account).delete()
    return Response({"ok": True})


class PersonViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Person.objects.all()
    serializer_class = PersonSerializer


class CompanyViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Company.objects.all()
    serializer_class = CompanySerializer


class JobViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Job.objects.all()
    serializer_class = JobSerializer


class ApplicationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Application.objects.all()
    serializer_class = ApplicationSerializer
