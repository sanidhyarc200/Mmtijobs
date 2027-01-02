"""
Data-only migration: replace every stored login token with its SHA-256
digest. Browsers keep the raw token they already have, and the server now
looks tokens up by digest, so existing sessions stay signed in. No schema
change. Irreversible by design (the raw values are intentionally gone).
"""

import hashlib

from django.db import migrations


def hash_tokens(apps, schema_editor):
    AuthToken = apps.get_model("domain", "AuthToken")
    for token in AuthToken.objects.all().iterator():
        token.key = hashlib.sha256(token.key.encode()).hexdigest()
        token.save(update_fields=["key"])


class Migration(migrations.Migration):
    dependencies = [("domain", "0001_initial")]

    operations = [migrations.RunPython(hash_tokens, migrations.RunPython.noop)]
