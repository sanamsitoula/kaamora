"""Who may take which work. Shared by household bookings and business shifts."""

from django.conf import settings
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone

from apps.accounts.models import User
from apps.common.exceptions import BusinessRuleError
from apps.profiles.models import Availability, StudentProfile, VerificationStatus

from .models import Booking

BUSY_BOOKING = [Booking.Status.ASSIGNED, Booking.Status.ACCEPTED, Booking.Status.IN_PROGRESS]

MAX_CANDIDATES = 50


def lock_eligible_student(student_id, starts_at, ends_at, *, home_visit, ignore_booking=None):
    """Lock the student's row, then check they may work this slot.

    The lock makes two simultaneous assignments for one student run one after
    the other, so the overlap check cannot be raced.
    """
    student = (
        User.objects.select_for_update(no_key=True)
        .filter(pk=student_id, role=User.Role.STUDENT, is_active=True)
        .first()
    )
    if student is None:
        raise BusinessRuleError("Choose an active student.")
    assert_verified_and_of_age(student, starts_at, home_visit=home_visit)
    if is_busy(student, starts_at, ends_at, ignore_booking=ignore_booking):
        raise BusinessRuleError("The student already has work at that time.")
    return student


def assert_verified_and_of_age(student, starts_at, *, home_visit):
    profile = StudentProfile.objects.filter(user=student).first()
    if profile is None or not profile.is_verified:
        raise BusinessRuleError("The student is not verified yet.")
    if home_visit:
        age = profile.age_on(timezone.localdate(starts_at))
        if age is None or age < settings.HOME_VISIT_MINIMUM_AGE:
            raise BusinessRuleError(
                f"Home visits need a student aged {settings.HOME_VISIT_MINIMUM_AGE} or older."
            )


def is_busy(student, starts_at, ends_at, *, ignore_booking=None):
    from apps.staffing.models import Application

    bookings = Booking.objects.filter(
        student=student, status__in=BUSY_BOOKING, starts_at__lt=ends_at, ends_at__gt=starts_at
    ).exclude(pk=ignore_booking)
    shifts = Application.objects.filter(
        student=student,
        status=Application.Status.APPROVED,
        shift__starts_at__lt=ends_at,
        shift__ends_at__gt=starts_at,
    )
    return bookings.exists() or shifts.exists()


def candidates(booking):
    """The 50 best verified, old enough, free students for a booking."""
    from apps.staffing.models import Application

    start, end = timezone.localtime(booking.starts_at), timezone.localtime(booking.ends_at)
    overlap = Q(starts_at__lt=booking.ends_at, ends_at__gt=booking.starts_at)
    busy = Booking.objects.filter(overlap, status__in=BUSY_BOOKING, student__isnull=False)
    on_shift = Application.objects.filter(
        status=Application.Status.APPROVED,
        shift__starts_at__lt=booking.ends_at,
        shift__ends_at__gt=booking.starts_at,
    )
    slots = Availability.objects.filter(
        student=OuterRef("user"),
        weekday=start.weekday(),
        start_time__lte=start.time(),
        end_time__gte=end.time(),
    )
    if start.date() != end.date():
        slots = slots.none()
    profiles = StudentProfile.objects.filter(
        verification_status=VerificationStatus.APPROVED, user__is_active=True
    )
    if booking.is_home_visit:
        profiles = profiles.filter(date_of_birth__lte=_latest_birth_date(start.date()))
    zones = StudentProfile.zones.through.objects.filter(
        studentprofile=OuterRef("pk"), zone=booking.zone_id
    )
    skills = StudentProfile.skills.through.objects.filter(
        studentprofile=OuterRef("pk"), category=booking.service.category_id
    )
    return (
        profiles.exclude(user__in=busy.values("student"))
        .exclude(user__in=on_shift.values("student"))
        .annotate(is_available=Exists(slots), serves_zone=Exists(zones), has_skill=Exists(skills))
        .select_related("user")
        .order_by("-is_available", "-serves_zone", "-has_skill", "user_id")[:MAX_CANDIDATES]
    )


def _latest_birth_date(day):
    """Born on or before this date means old enough for home visits on `day`."""
    year = day.year - settings.HOME_VISIT_MINIMUM_AGE
    try:
        return day.replace(year=year)
    except ValueError:  # 29 February in a non-leap birth year
        return day.replace(year=year, day=28)
