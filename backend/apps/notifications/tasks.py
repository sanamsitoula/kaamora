from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.utils import timezone
from django.utils.module_loading import import_string


@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=3)
def send_sms(phone, text):
    import_string(settings.SMS_BACKEND)().send(phone, text)


@shared_task
def send_booking_reminders():
    """Remind both parties once, in the 24 hours before an accepted booking."""
    from apps.bookings.models import Booking

    from .services import notify

    now = timezone.now()
    due = Booking.objects.filter(
        status=Booking.Status.ACCEPTED,
        reminded_at=None,
        starts_at__range=(now, now + timedelta(hours=24)),
    ).select_related("customer", "student", "service")
    sent = 0
    for booking in due:
        # Claim the row first so overlapping runs cannot send twice.
        if not Booking.objects.filter(pk=booking.pk, reminded_at=None).update(reminded_at=now):
            continue
        when = timezone.localtime(booking.starts_at).strftime("%d %b, %H:%M")
        for user in (booking.customer, booking.student):
            notify(user, "Booking reminder", f"{booking.service.name} on {when}.")
        sent += 1
    return sent
