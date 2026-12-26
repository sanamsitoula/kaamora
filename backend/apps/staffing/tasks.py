import logging
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from apps.common.exceptions import BusinessRuleError

from .models import Shift
from .services import close_shift

logger = logging.getLogger(__name__)


@shared_task
def close_overdue_shifts():
    """Close shifts a business forgot, so students are never left unpaid."""
    cutoff = timezone.now() - timedelta(hours=settings.SHIFT_AUTO_CLOSE_HOURS)
    overdue = Shift.objects.filter(status=Shift.Status.OPEN, ends_at__lt=cutoff)
    closed = 0
    for shift_id in list(overdue.values_list("pk", flat=True)[:200]):
        try:
            close_shift(None, shift_id)
            closed += 1
        except BusinessRuleError:
            logger.info("shift %s was closed by someone else", shift_id)
    return closed
