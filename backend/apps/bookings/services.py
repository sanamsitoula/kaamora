from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound

from apps.accounts.models import User
from apps.common.exceptions import BusinessRuleError
from apps.common.models import PlatformConfig, audit
from apps.notifications.services import notify
from apps.payments.pricing import booking_amounts, student_hourly_paisa
from apps.payments.services import set_payout

from .eligibility import assert_verified_and_of_age, lock_eligible_student
from .models import Booking, BookingEvent

S = Booking.Status

# The only status changes that can ever happen, and who may make each one.
TRANSITIONS = {
    (S.REQUESTED, S.ASSIGNED): {"ops"},
    (S.ASSIGNED, S.REQUESTED): {"ops", "student"},
    (S.ACCEPTED, S.REQUESTED): {"ops"},
    (S.ASSIGNED, S.ACCEPTED): {"student"},
    (S.ACCEPTED, S.IN_PROGRESS): {"student"},
    (S.IN_PROGRESS, S.COMPLETED): {"student", "ops"},
    # Operations settle work that happened without a check-in.
    (S.ACCEPTED, S.COMPLETED): {"ops"},
    (S.REQUESTED, S.CANCELLED): {"customer", "ops"},
    (S.ASSIGNED, S.CANCELLED): {"customer", "ops"},
    (S.ACCEPTED, S.CANCELLED): {"customer", "ops"},
}


def _party(booking, user):
    if user.is_staff:
        return "ops"
    if user.pk == booking.customer_id:
        return "customer"
    if user.pk == booking.student_id:
        return "student"
    raise NotFound()


def _move(booking, actor, to_status, note=""):
    if _party(booking, actor) not in TRANSITIONS.get((booking.status, to_status), set()):
        readable = booking.get_status_display().lower()
        raise BusinessRuleError(f"You cannot do that while the booking is {readable}.")
    BookingEvent.objects.create(
        booking=booking, actor=actor, from_status=booking.status, to_status=to_status, note=note
    )
    booking.status = to_status
    booking.save()
    return booking


def _lock(booking_id):
    booking = Booking.objects.select_for_update().filter(pk=booking_id).first()
    if booking is None:
        raise NotFound()
    return booking


def _require_active_customer(booking):
    if not User.objects.filter(pk=booking.customer_id, is_active=True).exists():
        raise BusinessRuleError("This customer's account is suspended.")


def quote(service, duration_minutes):
    config = PlatformConfig.load()
    hourly = student_hourly_paisa(service.hourly_rate_paisa, config.commission_bps)
    if hourly < config.min_hourly_wage_paisa:
        raise BusinessRuleError("This service is unavailable while its rate is being updated.")
    return booking_amounts(service.hourly_rate_paisa, duration_minutes, config.commission_bps)


@transaction.atomic
def create_booking(
    customer, *, service, starts_at, duration_minutes, idempotency_key=None, **details
):
    """Create a booking, or return the one already made with this idempotency key."""
    # The lock makes a retry wait for the first attempt, and account deletion too.
    if (
        not User.objects.select_for_update(no_key=True)
        .filter(pk=customer.pk, is_active=True)
        .exists()
    ):
        raise NotFound()
    if idempotency_key:
        existing = Booking.objects.filter(
            customer=customer, idempotency_key=idempotency_key
        ).first()
        if existing:
            same = (
                existing.service_id == service.pk
                and existing.starts_at == starts_at
                and existing.duration_minutes == duration_minutes
                and all(getattr(existing, name) == value for name, value in details.items())
            )
            if not same:
                raise BusinessRuleError(
                    "Your earlier request went through. Check your bookings before making another.",
                    code="idempotency_key_reused",
                )
            return existing
    price, commission = quote(service, duration_minutes)
    booking = Booking.objects.create(
        customer=customer,
        service=service,
        starts_at=starts_at,
        ends_at=starts_at + timedelta(minutes=duration_minutes),
        duration_minutes=duration_minutes,
        is_home_visit=service.is_home_visit,
        price_paisa=price,
        commission_paisa=commission,
        idempotency_key=idempotency_key,
        **details,
    )
    BookingEvent.objects.create(booking=booking, actor=customer, to_status=booking.status)
    return booking


@transaction.atomic
def assign(booking_id, staff, student_id):
    booking = _lock(booking_id)
    if booking.starts_at <= timezone.now():
        raise BusinessRuleError("The start time has passed.")
    _require_active_customer(booking)
    booking.student = lock_eligible_student(
        student_id, booking.starts_at, booking.ends_at, home_visit=booking.is_home_visit
    )
    _move(booking, staff, S.ASSIGNED)
    audit(staff, "booking.assign", booking, student=student_id)
    notify(booking.student, "New gig offered", "Open KaamSathi to accept or decline it.")
    return booking


@transaction.atomic
def unassign(booking_id, actor, note=""):
    """The student declines, or operations take the student off."""
    booking = _lock(booking_id)
    party = _party(booking, actor)
    student = booking.student
    _move(booking, actor, S.REQUESTED, note)
    booking.student = None
    booking.reminded_at = None
    booking.save(update_fields=["student", "reminded_at"])
    if party == "ops":
        audit(actor, "booking.unassign", booking, student=student.pk, note=note)
        notify(student, "Gig reassigned", "Operations removed you from a booking.")
    return booking


@transaction.atomic
def accept(booking_id, student):
    booking = _lock(booking_id)
    _party(booking, student)
    if booking.starts_at <= timezone.now():
        raise BusinessRuleError("The start time has passed.")
    _require_active_customer(booking)
    # Verification could have been revoked since the assignment.
    lock_eligible_student(
        student.pk,
        booking.starts_at,
        booking.ends_at,
        home_visit=booking.is_home_visit,
        ignore_booking=booking.pk,
    )
    _move(booking, student, S.ACCEPTED)
    notify(booking.customer, "Student confirmed", "Your booking has been accepted.")
    return booking


@transaction.atomic
def start(booking_id, student):
    booking = _lock(booking_id)
    _party(booking, student)
    now = timezone.now()
    opens = booking.starts_at - timedelta(minutes=settings.CHECK_IN_EARLY_MINUTES)
    if booking.status == S.ACCEPTED and not opens <= now <= booking.ends_at:
        raise BusinessRuleError(
            f"Check-in opens {settings.CHECK_IN_EARLY_MINUTES} minutes before the start time."
        )
    _require_active_customer(booking)
    # Verification could have been revoked since the student accepted.
    assert_verified_and_of_age(student, booking.starts_at, home_visit=booking.is_home_visit)
    booking.checked_in_at = now
    _move(booking, student, S.IN_PROGRESS)
    notify(booking.customer, "Work started", "Your student has checked in.")
    return booking


def _finish(booking, actor, price_paisa, payout_paisa, note=""):
    booking.settled_price_paisa = price_paisa
    booking.settled_payout_paisa = payout_paisa
    _move(booking, actor, S.COMPLETED, note)
    set_payout(booking.student, payout_paisa, booking=booking)
    return booking


def _require_time_worked(booking):
    """The full price needs the full time, so a late check-in means a late check-out."""
    early = timedelta(minutes=settings.CHECK_OUT_EARLY_MINUTES)
    finish = booking.ends_at
    if booking.checked_in_at:
        worked = booking.checked_in_at + timedelta(minutes=booking.duration_minutes)
        finish = max(finish, worked)
    if timezone.now() < finish - early:
        raise BusinessRuleError(
            "It is too early to check out. If the work was shorter than booked, contact support."
        )


@transaction.atomic
def complete(booking_id, actor):
    """Finish at the agreed price. Anything else goes through `settle`."""
    booking = _lock(booking_id)
    party = _party(booking, actor)
    if booking.status == S.ACCEPTED:
        raise BusinessRuleError("The student has not checked in.")
    if booking.status == S.IN_PROGRESS and party == "student":
        _require_time_worked(booking)
    agreed_payout = booking.price_paisa - booking.commission_paisa
    _finish(booking, actor, booking.price_paisa, agreed_payout)
    if party == "ops":
        audit(actor, "booking.complete", booking)
    notify(booking.customer, "Work finished", "Please rate your booking.")
    return booking


@transaction.atomic
def settle(booking_id, staff, *, price_paisa, payout_paisa, note):
    """Operations decide the final bill: partial work, missed check-ins, disputes.

    Works on started or completed bookings. The payout may exceed the price, in
    which case the platform absorbs the difference.
    """
    booking = _lock(booking_id)
    if booking.status not in {S.ACCEPTED, S.IN_PROGRESS, S.COMPLETED}:
        raise BusinessRuleError("Only accepted, started or completed work can be settled.")
    if booking.status == S.ACCEPTED and booking.starts_at > timezone.now():
        raise BusinessRuleError("This booking has not started. Cancel it instead.")
    if price_paisa > booking.price_paisa:
        raise BusinessRuleError("The final price cannot exceed the agreed price.")
    if payout_paisa > booking.price_paisa - booking.commission_paisa:
        raise BusinessRuleError("The payout cannot exceed the agreed payout.")
    before = {"price": booking.due_paisa, "payout": booking.student_payout_paisa}
    if booking.status == S.COMPLETED:
        booking.settled_price_paisa = price_paisa
        booking.settled_payout_paisa = payout_paisa
        booking.save(update_fields=["settled_price_paisa", "settled_payout_paisa"])
        set_payout(booking.student, payout_paisa, booking=booking)
        BookingEvent.objects.create(
            booking=booking, actor=staff, from_status=S.COMPLETED, to_status=S.COMPLETED, note=note
        )
    else:
        _finish(booking, staff, price_paisa, payout_paisa, note)
    audit(
        staff,
        "booking.settle",
        booking,
        before=before,
        price=price_paisa,
        payout=payout_paisa,
        note=note,
    )
    for user in (booking.customer, booking.student):
        notify(user, "Booking settled", note)
    return booking


@transaction.atomic
def cancel(booking_id, actor, note=""):
    booking = _lock(booking_id)
    party = _party(booking, actor)
    started = booking.status == S.ACCEPTED and booking.starts_at <= timezone.now()
    if party == "customer" and started:
        raise BusinessRuleError("The start time has passed. Raise a dispute if nobody came.")
    if booking.status != S.CANCELLED:
        booking.settled_price_paisa = booking.settled_payout_paisa = 0
    _move(booking, actor, S.CANCELLED, note)
    if party == "ops":
        audit(actor, "booking.cancel", booking, note=note)
    for user in {booking.customer, booking.student} - {actor, None}:
        notify(user, "Booking cancelled", note)
    return booking


def release_student(student, staff, note):
    """Return a suspended or rejected student's upcoming bookings to the pool."""
    upcoming = Booking.objects.filter(
        student=student, status__in=[S.ASSIGNED, S.ACCEPTED], starts_at__gt=timezone.now()
    ).order_by("pk")
    for booking_id in list(upcoming.values_list("pk", flat=True)):
        with transaction.atomic():
            booking = _lock(booking_id)
            if booking.student_id != student.pk or booking.status not in {S.ASSIGNED, S.ACCEPTED}:
                continue
            unassign(booking_id, staff, note)
            notify(booking.customer, "Finding another student", "Your student became unavailable.")


def release_customer(customer, staff, note):
    """Cancel a suspended customer's upcoming bookings, so nobody goes to them.

    Work past its start time is left for operations to settle. `start` refuses it.
    """
    not_started = [S.REQUESTED, S.ASSIGNED, S.ACCEPTED]
    rows = Booking.objects.filter(
        customer=customer, status__in=not_started, ends_at__gt=timezone.now()
    ).order_by("pk")
    for booking_id in list(rows.values_list("pk", flat=True)):
        with transaction.atomic():
            booking = _lock(booking_id)
            if booking.status not in not_started:
                continue
            if booking.status == S.ACCEPTED and booking.starts_at <= timezone.now():
                notify(booking.student, "Do not go to this booking", "Contact support.")
            else:
                cancel(booking_id, staff, note)
