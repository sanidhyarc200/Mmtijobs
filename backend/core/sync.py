"""
Mapping between frontend localStorage keys and server storage.

Collection keys (arrays of records) map to real tables; the rest live in
KeyValueEntry. `apply_changes` upserts/deletes individual records under the access rules
in core.access; reads are filtered per visitor the same way.
"""

from django.db import transaction

from . import access
from .models import Application, Company, Job, KeyValueEntry, Person


def _int_or_none(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _person_row(record, index):
    return Person(
        order_index=index,
        data=record,
        client_id=_int_or_none(record.get("id")),
        user_type=str(record.get("userType") or "")[:64],
        email=str(record.get("email") or "")[:254],
        name=str(record.get("name") or "")[:255],
    )


def _company_row(record, index):
    return Company(
        order_index=index,
        data=record,
        client_id=_int_or_none(record.get("id")),
        name=str(record.get("name") or "")[:255],
        email=str(record.get("email") or "")[:254],
    )


def _job_row(record, index):
    return Job(
        order_index=index,
        data=record,
        client_id=_int_or_none(record.get("id")),
        title=str(record.get("title") or "")[:255],
        company_name=str(record.get("company") or "")[:255],
        status=str(record.get("status") or "")[:64],
    )


def _application_row(record, index):
    return Application(
        order_index=index,
        data=record,
        job_client_id=_int_or_none(record.get("jobId")),
        user_client_id=_int_or_none(record.get("userId")),
        status=str(record.get("status") or "")[:64],
    )


COLLECTIONS = {
    "users": (Person, _person_row),
    "registeredCompanies": (Company, _company_row),
    "jobs": (Job, _job_row),
    "jobApplications": (Application, _application_row),
}

KV_KEYS = {
    "registeredCompany",
    "savedJobs",
    "applicants",
    "customJobTitles",
    "customQualifications",
}

SYNCABLE_KEYS = set(COLLECTIONS) | KV_KEYS


class SyncRejected(Exception):
    """Raised when a write must be refused as a whole (e.g. bulk delete)."""


# Staff can still delete, but never more than this many records in one
# request — protects against a buggy/stale browser wiping a table.
MAX_DELETES_PER_REQUEST = 25


def _load_rows(model, key, lock=False):
    qs = model.objects.all()
    if lock:
        qs = qs.select_for_update()
    rows = {}
    for row in qs:
        rk = access.record_key(key, row.data)
        if rk is not None and rk not in rows:
            rows[rk] = row
    return rows


def apply_changes(key, upserts, deletes, ident, allow_delete=True):
    """
    Upsert / delete individual records of one collection, enforcing
    core.access rules. Records the caller doesn't send are left alone, so
    concurrent writers (two people applying at once) never erase each
    other. Returns a stats dict.
    """
    model, build_row = COLLECTIONS[key]
    if not isinstance(upserts, list) or not isinstance(deletes, list):
        raise ValueError(f"'{key}' expects lists of records and keys")

    stats = {"created": 0, "updated": 0, "deleted": 0, "rejected": 0}
    with transaction.atomic():
        rows = _load_rows(model, key, lock=True)
        order_values = [r.order_index for r in rows.values()] or [0]
        low, high = min(order_values), max(order_values)

        for raw in upserts:
            if not isinstance(raw, dict):
                stats["rejected"] += 1
                continue
            rec = access.strip_secrets(raw)
            rk = access.record_key(key, rec)
            if rk is None or (key == "jobs" and rec.get("id") in DEAD_JOB_IDS):
                stats["rejected"] += 1
                continue
            existing = rows.get(rk)
            if existing is None and rec.get("__seeded") and not ident.is_staff:
                stats["rejected"] += 1  # never resurrect removed demo records
                continue
            allowed = access.authorize_upsert(key, rec, existing.data if existing else None, ident)
            if allowed is None:
                stats["rejected"] += 1
                continue
            if existing is not None:
                if existing.data == allowed:
                    continue
                fresh = build_row(allowed, existing.order_index)
                for f in model._meta.concrete_fields:
                    if f.name not in ("id", "order_index", "updated_at"):
                        setattr(existing, f.name, getattr(fresh, f.name))
                existing.save()
                stats["updated"] += 1
            else:
                # New jobs go on top (newest first); everything else appends.
                if key == "jobs":
                    low -= 1
                    index = low
                else:
                    high += 1
                    index = high
                row = build_row(allowed, index)
                row.save()
                rows[rk] = row
                stats["created"] += 1

        if allow_delete and deletes:
            targets = [rows[k] for k in deletes if isinstance(k, str) and k in rows]
            if len(targets) > MAX_DELETES_PER_REQUEST:
                raise SyncRejected(
                    f"Refusing to delete {len(targets)} '{key}' records in one request."
                )
            for row in targets:
                if access.authorize_delete(key, row.data, ident):
                    row.delete()
                    stats["deleted"] += 1
                else:
                    stats["rejected"] += 1
    return stats


def set_kv_scoped(key, value, ident):
    entry = KeyValueEntry.objects.filter(key=key).first()
    old = entry.value if entry else None
    allowed = access.authorize_kv(key, access.strip_secrets(value), old, ident)
    if allowed is None:
        return False
    KeyValueEntry.objects.update_or_create(key=key, defaults={"value": allowed})
    return True


# Job ids retired from the demo seed; never stored again.
DEAD_JOB_IDS = {910001, 910002, "static-1", "static-2", 900001, 900002}


def _all_records():
    return {key: [row.data for row in model.objects.all()] for key, (model, _) in COLLECTIONS.items()}


def collection_payload(key, ident=None, all_collections=None):
    ident = ident or access.Identity()
    all_collections = all_collections or _all_records()
    rows = all_collections.get(key, [])
    if key == "jobs":
        rows = [r for r in rows if r.get("id") not in DEAD_JOB_IDS]
    return access.strip_secrets(access.visible_records(key, rows, ident, all_collections))


def kv_payload(key, value, ident=None):
    return access.strip_secrets(access.visible_kv(key, value, ident or access.Identity()))


def full_snapshot(ident=None):
    # One query per table; hasData derives from the rows already fetched.
    ident = ident or access.Identity()
    everything = _all_records()
    collections = {key: collection_payload(key, ident, everything) for key in COLLECTIONS}
    kv_entries = list(KeyValueEntry.objects.all())
    for entry in kv_entries:
        collections[entry.key] = kv_payload(entry.key, entry.value, ident)
    has_data = bool(kv_entries) or any(everything[key] for key in COLLECTIONS)
    return {"hasData": has_data, "collections": collections}
