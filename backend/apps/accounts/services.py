import hashlib
import hmac
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import connection, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed, Throttled, ValidationError

from apps.notifications.tasks import send_sms

from .models import OtpChallenge, User

logger = logging.getLogger(__name__)
OTP_DIGITS = 6
INVALID_CODE = "That code is wrong or has expired."


def _hash_code(phone, code):
    message = f"{phone}:{code}".encode()
    return hmac.new(settings.SECRET_KEY.encode(), message, hashlib.sha256).hexdigest()


def _lock_phone(phone):
    """Serialise OTP work per phone so parallel requests cannot beat the limits."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", [phone])


@transaction.atomic
def request_otp(phone):
    """Create and send a code. Behaves the same whether or not the phone is registered."""
    _lock_phone(phone)
    now = timezone.now()
    recent = OtpChallenge.objects.filter(phone=phone, created_at__gt=now - timedelta(hours=1))
    latest = recent.order_by("-created_at").first()
    if latest:
        wait = settings.OTP_RESEND_SECONDS - (now - latest.created_at).total_seconds()
        if wait > 0:
            raise Throttled(wait=wait)
    today = OtpChallenge.objects.filter(phone=phone, created_at__gt=now - timedelta(days=1))
    if recent.count() >= settings.OTP_MAX_PER_HOUR or today.count() >= settings.OTP_MAX_PER_DAY:
        raise Throttled(wait=3600)
    sent = OtpChallenge.objects.filter(created_at__gt=now - timedelta(hours=1)).count()
    if sent >= settings.OTP_GLOBAL_MAX_PER_HOUR:
        # Protects the SMS bill from number-pumping. Logged as an error to alert someone.
        logger.error("Hourly OTP budget used up")
        raise Throttled(wait=3600)

    code = f"{secrets.randbelow(10**OTP_DIGITS):0{OTP_DIGITS}d}"
    # Earlier codes stay valid until they expire. Otherwise anyone could lock a
    # person out by requesting codes for their number.
    OtpChallenge.objects.create(
        phone=phone,
        code_hash=_hash_code(phone, code),
        expires_at=now + timedelta(seconds=settings.OTP_TTL_SECONDS),
    )
    text = f"{code} is your KaamSathi code. Never share it with anyone."
    transaction.on_commit(lambda: send_sms.delay(phone, text))
    return code


def _live_codes(phone):
    return OtpChallenge.objects.filter(
        phone=phone,
        consumed_at=None,
        expires_at__gt=timezone.now(),
        attempts__lt=settings.OTP_MAX_ATTEMPTS,
    )


def _check_otp(phone, code, *, consume):
    """Compare with every live code. A wrong guess counts against all of them."""
    with transaction.atomic():
        _lock_phone(phone)
        guess = _hash_code(phone, code)
        live = _live_codes(phone)
        if not any(hmac.compare_digest(row.code_hash, guess) for row in live):
            live.update(attempts=F("attempts") + 1)
            return False
        if consume:
            live.update(consumed_at=timezone.now())
        return True


def verify_otp(phone, code, role=None, full_name=""):
    """Exchange a code for a user, registering the phone on first use.

    Returns (user, created). The attempt counter commits even when the code is
    wrong, so failures must be raised outside the transaction.
    """
    existing = User.objects.filter(phone=phone).first()
    if existing is None and role is None:
        # Checked before consuming, so the client can ask for a role and retry.
        # The answer is only given to someone holding the right code.
        if not _check_otp(phone, code, consume=False):
            raise AuthenticationFailed(INVALID_CODE)
        raise ValidationError({"role": ["Choose an account type to finish signing up."]})
    if not _check_otp(phone, code, consume=True):
        raise AuthenticationFailed(INVALID_CODE)
    if existing is None:
        return User.objects.create_user(phone, role=role, full_name=full_name), True
    if existing.is_staff or not existing.is_active:
        # Staff accounts need a password; SMS alone must not grant ops access.
        raise AuthenticationFailed(INVALID_CODE)
    return existing, False
