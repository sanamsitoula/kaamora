from datetime import timedelta

import pytest
from django.utils import timezone

from apps.payments.models import Payout
from apps.profiles.models import BusinessProfile
from apps.staffing.models import Application, Shift
from apps.staffing.tasks import close_overdue_shifts

pytestmark = pytest.mark.django_db


@pytest.fixture
def approved(shift, student, business):
    application = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)
    business.call("post", f"/business/applications/{application['id']}/approve/", expect=200)
    return application


def rewind(shift, hours=5):
    """Move a shift into the past, along with any attendance."""
    # One reading of the clock: two would add microseconds, which round up to a paid minute.
    now = timezone.now()
    Shift.objects.filter(pk=shift["id"]).update(
        starts_at=now - timedelta(hours=hours),
        ends_at=now - timedelta(hours=hours - 4),
    )


def test_fill_work_and_close(shift, approved, student, business):
    path = f"/applications/{approved['id']}"
    student.call("post", f"{path}/check-in/", expect=200)
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=409)
    student.call("post", f"{path}/check-out/", expect=200)
    rewind(shift)
    row = Shift.objects.get()
    Application.objects.update(
        checked_in_at=row.starts_at - timedelta(minutes=20),
        checked_out_at=row.starts_at + timedelta(minutes=90),
    )
    closed = business.call("post", f"/business/shifts/{shift['id']}/close/", expect=200)
    # 90 minutes at NPR 200/h; arriving early is not paid.
    assert closed["wages_paisa"] == 30_000 and closed["commission_paisa"] == 4_500
    assert closed["total_due_paisa"] == 34_500
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 30_000
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=409)


def test_forgotten_check_out_pays_to_shift_end(shift, approved, business, student):
    rewind(shift)
    Application.objects.update(checked_in_at=Shift.objects.get().starts_at)
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=200)
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 80_000


def test_no_show_earns_nothing(shift, approved, business, student):
    rewind(shift)
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=200)
    assert Application.objects.get().status == "no_show"
    assert student.call("get", "/payouts/")["count"] == 0


def test_no_show_cannot_erase_attendance(shift, approved, business, student):
    student.call("post", f"/applications/{approved['id']}/check-in/", expect=200)
    rewind(shift)
    business.call("post", f"/business/applications/{approved['id']}/no-show/", expect=409)


def test_headcount_is_respected(shift, approved, business, make_user):
    other = make_user("student", verified=True)
    second = other.call("post", f"/shifts/{shift['id']}/apply/", expect=201)
    business.call("post", f"/business/applications/{second['id']}/approve/", expect=409)
    business.call("post", f"/business/applications/{second['id']}/reject/", expect=200)
    other.call("post", f"/applications/{second['id']}/check-in/", expect=409)


def test_business_isolation(shift, approved, make_user, student):
    rival = make_user("business", verified=True)
    assert rival.call("get", "/business/shifts/")["count"] == 0
    rival.call("get", f"/business/shifts/{shift['id']}/applications/", expect=404)
    rival.call("post", f"/business/shifts/{shift['id']}/cancel/", expect=404)
    rival.call("post", f"/business/applications/{approved['id']}/reject/", expect=404)
    rival.call("post", f"/business/jobs/{shift['job']}/close/", expect=404)
    stranger = make_user("student", verified=True)
    stranger.call("post", f"/applications/{approved['id']}/check-in/", expect=404)


def test_unverified_parties_are_blocked(make_user, catalog, shift):
    body = {
        "title": "x",
        "description": "x",
        "category": catalog["category"].pk,
        "zone": catalog["zone"].pk,
        "address": "x",
        "hourly_pay_paisa": 20_000,
    }
    make_user("business").call("post", "/business/jobs/", body, 409)
    make_user("student").call("post", f"/shifts/{shift['id']}/apply/", expect=409)
    low = {**body, "hourly_pay_paisa": 10_099}
    make_user("business", verified=True).call("post", "/business/jobs/", low, 409)


def test_apply_twice_and_withdraw(shift, student):
    pk = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    student.call("post", f"/shifts/{shift['id']}/apply/", expect=409)
    student.call("post", f"/applications/{pk}/withdraw/", expect=200)
    student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)


def test_shift_blocks_overlapping_booking(approved, booking, ops, student):
    data = {"student": student.user.pk}
    ops.call("post", f"/ops/bookings/{booking['id']}/assign/", data, 409)


def test_cancel_shift_releases_students(shift, approved, business, student):
    business.call("post", f"/business/shifts/{shift['id']}/cancel/", expect=200)
    assert student.call("get", "/applications/")["results"][0]["status"] == "cancelled"
    assert student.call("get", "/shifts/")["count"] == 0


def test_closed_job_takes_no_shifts(business, job):
    business.call("post", f"/business/jobs/{job['id']}/close/", expect=200)
    start = timezone.now() + timedelta(hours=1)
    body = {"starts_at": start, "ends_at": start + timedelta(hours=1), "headcount": 1}
    business.call("post", f"/business/jobs/{job['id']}/shifts/", body, 409)


def test_phone_hidden_until_approved(shift, student, business):
    pk = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    path = f"/business/shifts/{shift['id']}/applications/"
    assert business.call("get", path)[0]["phone"] is None
    business.call("post", f"/business/applications/{pk}/approve/", expect=200)
    assert business.call("get", path)[0]["phone"] == student.user.phone


def test_shift_money_from_payment_to_payout(shift, approved, business, student, ops):
    rewind(shift)
    Application.objects.update(checked_in_at=Shift.objects.get().starts_at)
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=200)
    pay = f"/ops/payouts/{student.call('get', '/payouts/')['results'][0]['id']}/pay/"
    body = {"method": "bank", "reference": "P1"}
    ops.call("post", pay, body, 409)
    money = {"shift": shift["id"], "method": "bank", "reference": "B1"}
    ops.call("post", "/ops/payments/", {**money, "amount_paisa": 92_001}, 409)
    ops.call("post", "/ops/payments/", {**money, "amount_paisa": 92_000}, 201)
    dispute = {"shift": shift["id"], "reason": "Hours wrong"}
    pk = business.call("post", "/disputes/", dispute, 201)["id"]
    ops.call("post", pay, body, 409)
    fix = {"paid_minutes": 120, "note": "Left at noon"}
    ops.call("post", f"/ops/applications/{approved['id']}/attendance/", fix, 200)
    ops.call("post", f"/ops/disputes/{pk}/resolve/", {"resolution": "Corrected"}, 200)
    ops.call("post", pay, body, 200)
    report = ops.call("get", "/ops/reports/reconciliation/", expect=200)
    assert report["payouts_paid_paisa"] == 40_000 and report["refunds_owed_paisa"] == 46_000
    assert report["commission_paisa"] == 6_000 and report["is_balanced"]
    ops.call(
        "post",
        f"/ops/applications/{approved['id']}/attendance/",
        {"paid_minutes": 60, "note": "x"},
        409,
    )


def test_ops_and_timer_close_forgotten_shifts(shift, approved, ops):
    rewind(shift)
    assert close_overdue_shifts() == 0
    rewind(shift, hours=60)
    assert close_overdue_shifts() == 1
    assert Shift.objects.get().status == "closed"
    # Turned up but never tapped check-in: operations can still pay them.
    fix = {"paid_minutes": 240, "note": "Manager confirmed"}
    ops.call("post", f"/ops/applications/{approved['id']}/attendance/", fix, 200)
    assert Payout.objects.get().amount_paisa == 80_000
    assert Shift.objects.get().wages_paisa == 80_000


def test_ops_can_close(shift, approved, ops, student):
    student.call("post", f"/ops/shifts/{shift['id']}/close/", expect=403)
    rewind(shift)
    ops.call("post", f"/ops/shifts/{shift['id']}/close/", expect=200)


def test_correction_before_closing_wins(shift, approved, ops, business, student):
    rewind(shift)
    Application.objects.update(checked_in_at=Shift.objects.get().starts_at)
    path = f"/ops/applications/{approved['id']}/attendance/"
    ops.call("post", path, {"paid_minutes": 241, "note": "x"}, 409)
    ops.call("post", path, {"paid_minutes": 30, "note": "Left early"}, 200)
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=200)
    assert Payout.objects.get().amount_paisa == 10_000


def test_no_show_has_a_grace_period(shift, approved, business):
    Shift.objects.update(starts_at=timezone.now() - timedelta(minutes=5))
    path = f"/business/applications/{approved['id']}/no-show/"
    business.call("post", path, expect=409)
    Shift.objects.update(starts_at=timezone.now() - timedelta(minutes=31))
    business.call("post", path, expect=200)


def test_revoked_business_loses_access(shift, student, business, ops):
    pk = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    BusinessProfile.objects.update(verification_status="rejected")
    business.call("post", f"/business/applications/{pk}/approve/", expect=409)
    BusinessProfile.objects.update(verification_status="approved")
    business.call("post", f"/business/applications/{pk}/approve/", expect=200)
    ops.call("post", f"/ops/kyc/{business.user.pk}/reject/", {"note": "Fraud"}, 200)
    assert Shift.objects.get().status == "cancelled"


def test_revoked_student_loses_shift(shift, approved, student, ops):
    ops.call("post", f"/ops/kyc/{student.user.pk}/reject/", {"note": "Fake"}, 200)
    assert Application.objects.get().status == "cancelled"


def test_address_only_after_approval(shift, student, business):
    assert student.call("get", "/shifts/")["results"][0]["address"] is None
    pk = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    assert student.call("get", "/applications/")["results"][0]["shift"]["address"] is None
    business.call("post", f"/business/applications/{pk}/approve/", expect=200)
    assert student.call("get", "/applications/")["results"][0]["shift"]["address"] == "Thamel"


def test_largest_allowed_shift_can_close(business, job, make_user):
    now = timezone.now()
    Shift.objects.create(
        job_id=job["id"],
        starts_at=now - timedelta(hours=13),
        ends_at=now - timedelta(hours=1),
        headcount=1,
        hourly_pay_paisa=2_000_000_000,
        commission_bps=1_500,
    )
    row = Shift.objects.get()
    Application.objects.create(
        shift=row,
        student=make_user("student").user,
        status="approved",
        checked_in_at=row.starts_at,
    )
    closed = business.call("post", f"/business/shifts/{row.pk}/close/", expect=200)
    assert closed["wages_paisa"] == 24_000_000_000
