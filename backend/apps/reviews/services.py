from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import NotFound

from apps.bookings.models import Booking
from apps.common.exceptions import BusinessRuleError
from apps.common.models import audit
from apps.notifications.services import notify
from apps.staffing.models import Application, Shift

from .models import Dispute, Review


def add_review(author, booking_id, rating, comment):
    booking = Booking.objects.filter(Q(customer=author) | Q(student=author), pk=booking_id).first()
    if booking is None:
        raise NotFound()
    if booking.status != Booking.Status.COMPLETED:
        raise BusinessRuleError("You can review a booking once it is completed.")
    subject = booking.student if author.pk == booking.customer_id else booking.customer
    try:
        with transaction.atomic():
            return Review.objects.create(
                booking=booking, author=author, subject=subject, rating=rating, comment=comment
            )
    except IntegrityError as exc:
        raise BusinessRuleError("You have already reviewed this booking.") from exc


def _dispute_subject(user, booking_id, shift_id):
    """Find and lock a booking or shift the user took part in.

    The lock is the one payouts take, so a dispute and a payout cannot cross.
    """
    if booking_id:
        rows = Booking.objects.filter(Q(customer=user) | Q(student=user), pk=booking_id)
        subject = rows.select_for_update().first()
        disputable = subject and subject.status != Booking.Status.REQUESTED
        return {"booking": subject}, disputable
    worked = Application.objects.filter(
        student=user,
        status__in=[
            Application.Status.APPROVED,
            Application.Status.COMPLETED,
            Application.Status.NO_SHOW,
        ],
    )
    rows = Shift.objects.filter(
        Q(job__business=user) | Q(pk__in=worked.values("shift")), pk=shift_id
    )
    subject = rows.select_for_update(of=("self",)).first()
    return {"shift": subject}, subject is not None


def raise_dispute(user, reason, booking=None, shift=None):
    with transaction.atomic():
        subject, disputable = _dispute_subject(user, booking, shift)
        if None in subject.values():
            raise NotFound()
        if not disputable:
            raise BusinessRuleError("Cancel this request instead of disputing it.")
        if Dispute.objects.filter(raised_by=user, status=Dispute.Status.OPEN, **subject).exists():
            raise BusinessRuleError("You already have an open dispute about this.")
        return Dispute.objects.create(raised_by=user, reason=reason, **subject)


@transaction.atomic
def resolve_dispute(staff, dispute_id, resolution):
    dispute = Dispute.objects.select_for_update().filter(pk=dispute_id).first()
    if dispute is None:
        raise NotFound()
    if dispute.status != Dispute.Status.OPEN:
        raise BusinessRuleError("This dispute is already resolved.")
    dispute.status = Dispute.Status.RESOLVED
    dispute.resolution = resolution
    dispute.resolved_by = staff
    dispute.resolved_at = timezone.now()
    dispute.save()
    audit(staff, "dispute.resolve", dispute, resolution=resolution)
    notify(dispute.raised_by, "Dispute resolved", resolution)
    return dispute
