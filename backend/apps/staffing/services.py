import math
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound

from apps.bookings.eligibility import assert_verified_and_of_age, lock_eligible_student
from apps.common.exceptions import BusinessRuleError
from apps.common.models import PlatformConfig, audit
from apps.notifications.services import notify
from apps.payments.pricing import shift_commission, shift_wage
from apps.payments.services import set_payout
from apps.profiles.models import BusinessProfile, VerificationStatus

from .models import Application, Job, Shift

A = Application.Status


def _may_host(business_id):
    """Read fresh: verification or the account may have been withdrawn a moment ago."""
    return BusinessProfile.objects.filter(
        user=business_id, user__is_active=True, verification_status=VerificationStatus.APPROVED
    ).exists()


def require_verified_business(user):
    if not _may_host(user.pk):
        raise BusinessRuleError("Your business must be verified before you can post work.")


def check_minimum_pay(hourly_pay_paisa):
    if hourly_pay_paisa < PlatformConfig.load().min_hourly_wage_paisa:
        raise BusinessRuleError("The pay is below the minimum hourly wage.")


def _lock_shift(**lookup):
    shift = Shift.objects.select_for_update().filter(**lookup).first()
    if shift is None:
        raise NotFound()
    return shift


def _lock_application(application_id, **owner):
    """Lock shift first, then application: one order everywhere, so no deadlocks."""
    row = Application.objects.filter(pk=application_id, **owner).values("shift_id").first()
    if row is None:
        raise NotFound()
    shift = _lock_shift(pk=row["shift_id"])
    application = Application.objects.select_for_update().get(pk=application_id)
    return shift, application


def _require(condition, message):
    if not condition:
        raise BusinessRuleError(message)


@transaction.atomic
def create_job(business, **data):
    require_verified_business(business)
    check_minimum_pay(data["hourly_pay_paisa"])
    return Job.objects.create(business=business, **data)


@transaction.atomic
def close_job(business, job_id):
    """Stop taking new shifts. Shifts already posted carry on."""
    job = Job.objects.select_for_update().filter(pk=job_id, business=business).first()
    if job is None:
        raise NotFound()
    job.status = Job.Status.CLOSED
    job.save(update_fields=["status"])
    return job


@transaction.atomic
def create_shift(business, job_id, **data):
    job = Job.objects.select_for_update().filter(pk=job_id, business=business).first()
    if job is None:
        raise NotFound()
    require_verified_business(business)
    _require(job.status == Job.Status.OPEN, "This job is closed.")
    check_minimum_pay(job.hourly_pay_paisa)
    return Shift.objects.create(
        job=job,
        hourly_pay_paisa=job.hourly_pay_paisa,
        commission_bps=PlatformConfig.load().commission_bps,
        **data,
    )


@transaction.atomic
def apply(student, shift_id):
    shift = _lock_shift(pk=shift_id)
    _require(shift.status == Shift.Status.OPEN, "This shift is no longer open.")
    _require(shift.starts_at > timezone.now(), "This shift has already started.")
    _require(_may_host(shift.job.business_id), "This shift is no longer open.")
    lock_eligible_student(
        student.pk, shift.starts_at, shift.ends_at, home_visit=shift.job.is_home_visit
    )
    application = Application.objects.filter(shift=shift, student=student).first()
    if application is None:
        application = Application(shift=shift, student=student)
    else:
        may_reapply = application.status in {A.WITHDRAWN, A.CANCELLED}
        _require(may_reapply, "You have already applied for this shift.")
        application.status = A.APPLIED
    application.save()
    notify(shift.job.business, "New applicant", f"{student.full_name} applied: {shift.job.title}.")
    return application


@transaction.atomic
def withdraw(student, application_id):
    shift, application = _lock_application(application_id, student=student)
    _require(application.status in {A.APPLIED, A.APPROVED}, "You cannot withdraw now.")
    _require(application.checked_in_at is None, "You have already checked in.")
    _require(shift.starts_at > timezone.now(), "The shift has already started.")
    was_approved = application.status == A.APPROVED
    application.status = A.WITHDRAWN
    application.save(update_fields=["status"])
    if was_approved:
        notify(shift.job.business, "Student withdrew", f"A place is open again: {shift.job.title}.")
    return application


@transaction.atomic
def decide(business, application_id, approve):
    shift, application = _lock_application(application_id, shift__job__business=business)
    _require(shift.status == Shift.Status.OPEN, "This shift is no longer open.")
    _require(application.status == A.APPLIED, "This application was already decided.")
    if approve:
        require_verified_business(business)
        _require(shift.ends_at > timezone.now(), "This shift is over.")
        filled = shift.applications.filter(status=A.APPROVED).count()
        _require(filled < shift.headcount, "Every place on this shift is filled.")
        lock_eligible_student(
            application.student_id,
            shift.starts_at,
            shift.ends_at,
            home_visit=shift.job.is_home_visit,
        )
    application.status = A.APPROVED if approve else A.REJECTED
    application.save(update_fields=["status"])
    title = "Shift confirmed" if approve else "Application not selected"
    notify(application.student, title, shift.job.title)
    return application


@transaction.atomic
def check_in(student, application_id):
    shift, application = _lock_application(application_id, student=student)
    now = timezone.now()
    opens = shift.starts_at - timedelta(minutes=settings.CHECK_IN_EARLY_MINUTES)
    _require(application.status == A.APPROVED, "You are not confirmed for this shift.")
    _require(shift.status == Shift.Status.OPEN, "This shift is no longer open.")
    _require(application.checked_in_at is None, "You have already checked in.")
    _require(
        opens <= now < shift.ends_at,
        f"Check-in opens {settings.CHECK_IN_EARLY_MINUTES} minutes before the shift.",
    )
    _require(
        _may_host(shift.job.business_id), "This business is no longer verified. Contact support."
    )
    assert_verified_and_of_age(student, shift.starts_at, home_visit=shift.job.is_home_visit)
    application.checked_in_at = now
    application.save(update_fields=["checked_in_at"])
    return application


@transaction.atomic
def check_out(student, application_id):
    shift, application = _lock_application(application_id, student=student)
    _require(application.status == A.APPROVED, "You are not confirmed for this shift.")
    _require(shift.status == Shift.Status.OPEN, "This shift is no longer open.")
    _require(application.checked_in_at is not None, "Check in first.")
    _require(application.checked_out_at is None, "You have already checked out.")
    application.checked_out_at = timezone.now()
    application.save(update_fields=["checked_out_at"])
    return application


@transaction.atomic
def mark_no_show(business, application_id):
    """Record that an approved student never came. Not possible after a check-in."""
    shift, application = _lock_application(application_id, shift__job__business=business)
    _require(shift.status == Shift.Status.OPEN, "This shift is no longer open.")
    _require(application.status == A.APPROVED, "This student is not confirmed.")
    grace = timedelta(minutes=settings.NO_SHOW_GRACE_MINUTES)
    _require(
        shift.starts_at + grace < timezone.now(),
        f"Wait {settings.NO_SHOW_GRACE_MINUTES} minutes after the start.",
    )
    _require(
        application.checked_in_at is None,
        "This student checked in. Raise a dispute if they did not attend.",
    )
    _require(application.paid_minutes is None, "Operations have already settled this attendance.")
    application.status = A.NO_SHOW
    application.save(update_fields=["status"])
    notify(application.student, "Marked as no-show", shift.job.title)
    return application


def _worked_minutes(shift, application):
    """Minutes inside the scheduled shift. A forgotten check-out counts to the end."""
    start = max(application.checked_in_at, shift.starts_at)
    end = min(application.checked_out_at or shift.ends_at, shift.ends_at)
    return max(0, math.ceil((end - start).total_seconds() / 60))


def _owned(actor):
    """Operations may act on any shift, a business only on its own."""
    return {} if actor is None or actor.is_staff else {"job__business": actor}


def _settle_attendance(shift, application):
    """Set the final status and minutes. Operations' correction, if any, wins."""
    if application.status == A.APPLIED:
        application.status = A.REJECTED
    else:
        if application.paid_minutes is None and application.checked_in_at:
            application.paid_minutes = _worked_minutes(shift, application)
        application.status = A.COMPLETED if application.paid_minutes else A.NO_SHOW
    application.save()


def _bill(shift):
    """Recompute the shift total from every student's paid minutes."""
    minutes = shift.applications.filter(status=A.COMPLETED).values_list("paid_minutes", flat=True)
    shift.wages_paisa = sum(shift_wage(shift.hourly_pay_paisa, m) for m in minutes)
    shift.commission_paisa = shift_commission(shift.wages_paisa, shift.commission_bps)


@transaction.atomic
def close_shift(actor, shift_id):
    """Settle attendance and create one payout per student who worked.

    `actor` is the business, operations, or None for the automatic close.
    """
    shift = _lock_shift(pk=shift_id, **_owned(actor))
    _require(shift.status == Shift.Status.OPEN, "This shift is already closed.")
    _require(shift.ends_at <= timezone.now(), "You can close the shift after it ends.")
    for application in shift.applications.select_for_update().filter(
        status__in=[A.APPLIED, A.APPROVED]
    ):
        _settle_attendance(shift, application)
        if application.paid_minutes:
            wage = shift_wage(shift.hourly_pay_paisa, application.paid_minutes)
            set_payout(application.student, wage, application=application)
    _bill(shift)
    shift.status = Shift.Status.CLOSED
    shift.closed_at = timezone.now()
    shift.save()
    audit(actor, "shift.close", shift, wages=shift.wages_paisa, commission=shift.commission_paisa)
    return shift


@transaction.atomic
def correct_attendance(staff, application_id, *, paid_minutes, note):
    """Operations override the minutes to pay, before or after the shift closes."""
    shift, application = _lock_application(application_id)
    _require(shift.status != Shift.Status.CANCELLED, "This shift was cancelled.")
    _require(shift.starts_at <= timezone.now(), "The shift has not started.")
    _require(
        application.status in {A.APPROVED, A.COMPLETED, A.NO_SHOW, A.CANCELLED},
        "This student was not confirmed for the shift.",
    )
    scheduled = math.ceil((shift.ends_at - shift.starts_at).total_seconds() / 60)
    _require(paid_minutes <= scheduled, f"The shift was only {scheduled} minutes long.")
    before = application.paid_minutes
    application.paid_minutes = paid_minutes
    if shift.status == Shift.Status.CLOSED:
        application.status = A.COMPLETED if paid_minutes else A.NO_SHOW
        application.save()
        wage = shift_wage(shift.hourly_pay_paisa, paid_minutes)
        set_payout(application.student, wage, application=application)
        _bill(shift)
        shift.save()
    else:
        if application.status != A.APPROVED:
            filled = shift.applications.filter(status=A.APPROVED).count()
            _require(
                filled < shift.headcount,
                "Another student took this place. Correct it after the shift is closed.",
            )
        application.status = A.APPROVED
        application.save()
    audit(staff, "attendance.correct", application, before=before, minutes=paid_minutes, note=note)
    for user in (application.student, shift.job.business):
        notify(user, "Attendance corrected", note)
    return application


@transaction.atomic
def cancel_shift(actor, shift_id):
    shift = _lock_shift(pk=shift_id, **_owned(actor))
    _require(shift.status == Shift.Status.OPEN, "This shift is already closed.")
    _require(shift.starts_at > timezone.now(), "A shift that has started cannot be cancelled.")
    checked_in = shift.applications.filter(checked_in_at__isnull=False).exists()
    _require(not checked_in, "A student has already checked in.")
    affected = shift.applications.select_for_update().filter(status__in=[A.APPLIED, A.APPROVED])
    for application in affected:
        application.status = A.CANCELLED
        application.save(update_fields=["status"])
        notify(application.student, "Shift cancelled", shift.job.title)
    shift.status = Shift.Status.CANCELLED
    shift.save(update_fields=["status"])
    audit(actor, "shift.cancel", shift)
    return shift


def release_student(student):
    """Take a suspended or rejected student off shifts that have not started."""
    upcoming = Application.objects.filter(
        student=student, status__in=[A.APPLIED, A.APPROVED], shift__starts_at__gt=timezone.now()
    ).order_by("shift_id")
    for application_id in list(upcoming.values_list("pk", flat=True)):
        with transaction.atomic():
            shift, application = _lock_application(application_id)
            if application.status not in {A.APPLIED, A.APPROVED} or application.checked_in_at:
                continue
            if application.status == A.APPROVED:
                notify(shift.job.business, "A place is open again", shift.job.title)
            application.status = A.CANCELLED
            application.save(update_fields=["status"])


def release_business_shifts(business, staff):
    """A suspended or rejected business may not bring students to a workplace."""
    current = Shift.objects.filter(
        job__business=business, status=Shift.Status.OPEN, ends_at__gt=timezone.now()
    ).order_by("pk")
    for shift_id in list(current.values_list("pk", flat=True)):
        with transaction.atomic():
            shift = _lock_shift(pk=shift_id)
            if shift.status != Shift.Status.OPEN:
                continue
            checked_in = shift.applications.filter(checked_in_at__isnull=False).exists()
            if shift.starts_at > timezone.now() and not checked_in:
                cancel_shift(staff, shift_id)
            else:
                _turn_away(shift)


def _turn_away(shift):
    """Stop students who have not arrived. Work already under way can still be paid."""
    waiting = shift.applications.select_for_update().filter(
        status__in=[A.APPLIED, A.APPROVED], checked_in_at=None, paid_minutes=None
    )
    for application in waiting:
        # Not a no-show. If the student did work, operations can correct the attendance.
        application.status = A.CANCELLED if application.status == A.APPROVED else A.REJECTED
        application.save(update_fields=["status"])
        notify(application.student, "Do not go to this shift", shift.job.title)
