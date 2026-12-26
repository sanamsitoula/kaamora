"""Account deletion.

Personal data goes; money and work records stay, linked to an anonymous row,
because the other party and the accounts still need them.
"""

from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from apps.bookings.models import Booking
from apps.common.exceptions import BusinessRuleError
from apps.common.models import audit
from apps.payments.models import Payout
from apps.payments.services import received_paisa
from apps.reviews.models import Dispute
from apps.staffing.models import Application, Shift

from .models import OtpChallenge, User
from .tokens import revoke_all

FINAL = [Booking.Status.COMPLETED, Booking.Status.CANCELLED]
DELETED_NAME = "Deleted user"


def _blocking_reason(user):
    if user.is_staff:
        return "Staff accounts are managed in Django admin."
    bookings = Booking.objects.filter(Q(customer=user) | Q(student=user))
    if bookings.exclude(status__in=FINAL).exists():
        return "Finish or cancel your bookings first."
    if Shift.objects.filter(job__business=user, status=Shift.Status.OPEN).exists():
        return "Close or cancel your shifts first."
    working = [Application.Status.APPLIED, Application.Status.APPROVED]
    if Application.objects.filter(student=user, status__in=working).exists():
        return "Withdraw from or finish your shifts first."
    if Payout.objects.filter(student=user, status=Payout.Status.PENDING).exists():
        return "You still have a payout on the way."
    involved = Q(raised_by=user) | Q(booking__customer=user) | Q(booking__student=user)
    involved |= Q(shift__job__business=user)
    if Dispute.objects.filter(involved, status=Dispute.Status.OPEN).exists():
        return "A dispute is still open."
    if _has_open_balance(user):
        return "A payment or refund is still open."
    return None


def _has_open_balance(user):
    bookings = Booking.objects.filter(customer=user).annotate(due=F("settled_price_paisa"))
    if any(received_paisa(booking=row) != row.due for row in bookings):
        return True
    shifts = Shift.objects.filter(job__business=user)
    return any(received_paisa(shift=row) != (row.total_due_paisa or 0) for row in shifts)


def _delete_files(user):
    for document in user.kyc_documents.all():
        storage, name = document.file.storage, document.file.name
        document.delete()
        transaction.on_commit(lambda storage=storage, name=name: storage.delete(name))


@transaction.atomic
def delete_account(user):
    user = User.objects.select_for_update(no_key=True).get(pk=user.pk)
    if reason := _blocking_reason(user):
        raise BusinessRuleError(reason)
    _delete_files(user)
    for profile in ("student_profile", "customer_profile", "business_profile"):
        if hasattr(user, profile):
            getattr(user, profile).delete()
    user.availability.all().delete()
    user.notifications.all().delete()
    user.bookings.update(address="", notes="")
    user.jobs.update(address="")
    # Kept until `purge_old_codes` runs: deleting them here would reset the SMS limits.
    OtpChallenge.objects.filter(phone=user.phone, consumed_at=None).update(
        consumed_at=timezone.now()
    )
    revoke_all(user)
    user.phone = f"deleted-{user.pk}"
    user.full_name = DELETED_NAME
    user.is_active = False
    user.set_unusable_password()
    user.save()
    audit(None, "user.delete", user)
