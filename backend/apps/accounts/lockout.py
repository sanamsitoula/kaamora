"""Password lockout shared by the staff API sign-in and Django admin.

Failures count per phone and IP, so a stranger cannot lock staff out of their
own office. A much higher ceiling per phone still stops a distributed attack.
"""

import logging

from django.contrib.admin.forms import AdminAuthenticationForm
from django.core.cache import cache
from django.core.exceptions import ValidationError
from rest_framework.throttling import BaseThrottle

from .models import normalize_phone

logger = logging.getLogger("kaamsathi.security")
WINDOW_SECONDS = 15 * 60
MAX_PER_PHONE_AND_IP = 5
MAX_PER_PHONE = 50


def _limits(request, phone):
    phone = normalize_phone(phone)
    ip = BaseThrottle().get_ident(request)
    return [
        (f"login-fail:{phone}:{ip}", MAX_PER_PHONE_AND_IP),
        (f"login-fail:{phone}", MAX_PER_PHONE),
    ]


def is_locked(request, phone):
    return any(cache.get(key, 0) >= limit for key, limit in _limits(request, phone))


def record_failure(request, phone):
    for key, _ in _limits(request, phone):
        if not cache.add(key, 1, WINDOW_SECONDS):
            try:
                cache.incr(key)
            except ValueError:  # Expired between the two calls.
                cache.set(key, 1, WINDOW_SECONDS)
    logger.warning("staff sign-in failed", extra={"fields": {"phone_suffix": str(phone)[-3:]}})


def record_success(request, phone):
    cache.delete(_limits(request, phone)[0][0])


class LockoutAdminForm(AdminAuthenticationForm):
    def clean(self):
        phone = self.data.get("username", "")
        if is_locked(self.request, phone):
            raise ValidationError("Too many attempts. Try again in 15 minutes.")
        try:
            cleaned = super().clean()
        except ValidationError:
            record_failure(self.request, phone)
            raise
        record_success(self.request, phone)
        return cleaned
