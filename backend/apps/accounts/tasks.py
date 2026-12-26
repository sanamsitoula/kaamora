from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from .models import OtpChallenge

KEEP = timedelta(days=2)


@shared_task
def purge_old_codes():
    """Remove sign-in codes, and the phone numbers on them, once no limit needs them."""
    deleted, _ = OtpChallenge.objects.filter(created_at__lt=timezone.now() - KEEP).delete()
    return deleted
