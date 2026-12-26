"""Refresh tokens with families.

Every sign-in starts a family. Each refresh replaces the token inside it. If a
replaced token is ever used again, someone holds a stolen copy, so the whole
family is revoked.
"""

from datetime import timedelta
from uuid import uuid4

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken, UntypedToken
from rest_framework_simplejwt.utils import datetime_from_epoch

SIGN_IN_AGAIN = "Please sign in again."


def issue(user, family=None, started=None):
    token = RefreshToken()
    token["user_id"] = str(user.pk)
    token["family"] = family or uuid4().hex
    token["started"] = started or int(timezone.now().timestamp())
    OutstandingToken.objects.create(
        user=user,
        jti=token["jti"],
        token=str(token),
        created_at=token.current_time,
        expires_at=datetime_from_epoch(token["exp"]),
    )
    return token


def _blacklist(rows):
    BlacklistedToken.objects.bulk_create(
        [BlacklistedToken(token=row) for row in rows], ignore_conflicts=True
    )


def _open_tokens(user):
    return OutstandingToken.objects.filter(
        user=user, blacklistedtoken=None, expires_at__gt=timezone.now()
    )


def revoke_all(user):
    """End every session a user has."""
    _blacklist(_open_tokens(user))


def _revoke_family(user, family):
    members = []
    for row in _open_tokens(user):
        try:
            if UntypedToken(row.token).get("family") == family:
                members.append(row)
        except TokenError:
            continue  # Expired or already unusable.
    _blacklist(members)


def _decode(raw):
    try:
        # Signature, type and expiry only; the blacklist is checked under a lock.
        token = UntypedToken(raw)
        if token.get("token_type") != RefreshToken.token_type:
            raise AuthenticationFailed(SIGN_IN_AGAIN)
        return token
    except TokenError as exc:
        raise AuthenticationFailed(SIGN_IN_AGAIN) from exc


def rotate(raw):
    """Swap a refresh token for a new one, exactly once."""
    token = _decode(raw)
    with transaction.atomic():
        row = (
            OutstandingToken.objects.select_for_update(of=("self",))
            .select_related("user")
            .filter(jti=token["jti"])
            .first()
        )
        fresh = None
        if row and row.user and row.user.is_active:
            started = int(token.get("started", 0))
            age = timezone.now() - datetime_from_epoch(started)
            if BlacklistedToken.objects.filter(token=row).exists():
                _revoke_family(row.user, token.get("family"))
            elif age < timedelta(days=settings.SESSION_MAX_DAYS):
                _blacklist([row])
                fresh = issue(row.user, token["family"], started)
    # Raised outside the block, so a family revocation is committed.
    if fresh is None:
        raise AuthenticationFailed(SIGN_IN_AGAIN)
    return fresh


@transaction.atomic
def revoke(raw):
    """End the whole session. The lock waits for a refresh that is still running,
    so the token it produced is revoked as well."""
    token = _decode(raw)
    rows = OutstandingToken.objects.select_for_update(of=("self",)).select_related("user")
    row = rows.filter(jti=token["jti"]).first()
    if row is None:
        return
    _blacklist([row])
    if row.user:
        _revoke_family(row.user, token.get("family"))
