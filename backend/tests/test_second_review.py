"""Problems found by the second independent review, kept as regression tests."""

import io
import logging
import subprocess
import sys
import threading
import time
from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import OperationalError, connections
from django.utils import timezone
from PIL import Image

from apps.accounts import deletion, services, tokens
from apps.accounts.models import OtpChallenge
from apps.accounts.tasks import purge_old_codes
from apps.bookings import services as bookings
from apps.bookings.models import Booking
from apps.common import middleware, observability
from apps.common.observability import RedactSignedLinks
from apps.payments.services import npr
from apps.staffing import services as staffing
from apps.staffing.models import Application, Shift
from apps.verification import services as verification

SUSPEND = {"is_active": False, "reason": "Safety"}


def accept_booking(ops, student, pk):
    ops.call("post", f"/ops/bookings/{pk}/assign/", {"student": student.user.pk}, 200)
    student.call("post", f"/bookings/{pk}/accept/", expect=200)


def approve(business, student, shift):
    pk = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    business.call("post", f"/business/applications/{pk}/approve/", expect=200)
    return pk


def move_shift(pk, start, end):
    now = timezone.now()
    Shift.objects.filter(pk=pk).update(
        starts_at=now + timedelta(minutes=start), ends_at=now + timedelta(minutes=end)
    )


def test_multi_picture_phone_photo_is_accepted(make_user):
    photo = io.BytesIO()
    second = Image.new("RGB", (64, 64), "blue")
    Image.new("RGB", (64, 64), "red").save(photo, "MPO", save_all=True, append_images=[second])
    body = {
        "doc_type": "citizenship",
        "file": SimpleUploadedFile("p.jpg", photo.getvalue(), "image/jpeg"),
    }
    make_user("student").call("post", "/kyc/documents/", body, 201, format="multipart")


def test_database_url_options_survive():
    code = (
        "import os; os.environ['DATABASE_URL']="
        "'postgres://u:p@localhost/x?sslmode=verify-full&options=-c%20work_mem%3D8MB';"
        "from config import settings as s; o=s.DATABASES['default']['OPTIONS'];"
        "assert o['sslmode']=='verify-full' and o['connect_timeout']==5;"
        "assert 'statement_timeout' in o['options'] and 'work_mem' in o['options']"
    )
    subprocess.run([sys.executable, "-c", code], check=True, timeout=60)  # noqa: S603


def test_business_cannot_undo_an_attendance_correction(business, student, shift, ops):
    pk = approve(business, student, shift)
    move_shift(shift["id"], -300, -60)
    body = {"paid_minutes": 240, "note": "Worked"}
    ops.call("post", f"/ops/applications/{pk}/attendance/", body, 200)
    business.call("post", f"/business/applications/{pk}/no-show/", expect=409)
    business.call("post", f"/business/shifts/{shift['id']}/close/", expect=200)
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 80_000


@pytest.mark.parametrize("start", [30, -10])
def test_suspended_business_receives_no_more_students(start, business, make_user, shift, ops):
    Shift.objects.filter(pk=shift["id"]).update(headcount=2)
    first, second = make_user("student", verified=True), make_user("student", verified=True)
    here, coming = approve(business, first, shift), approve(business, second, shift)
    first.call("post", f"/applications/{here}/check-in/", expect=200)
    move_shift(shift["id"], start, 200)
    ops.call("post", f"/ops/users/{business.user.pk}/active/", SUSPEND, 200)
    second.call("post", f"/applications/{coming}/check-in/", expect=409)
    assert Application.objects.get(pk=coming).status == "cancelled"
    assert Application.objects.get(pk=here).status == "approved"
    assert second.user.notifications.filter(title="Do not go to this shift").exists()


def test_turned_away_student_is_not_a_no_show(business, student, shift, ops):
    pk = approve(business, student, shift)
    move_shift(shift["id"], -10, 200)
    ops.call("post", f"/ops/kyc/{business.user.pk}/reject/", {"note": "Fake"}, 200)
    move_shift(shift["id"], -300, -60)
    business.call("post", f"/business/applications/{pk}/no-show/", expect=409)
    staffing.close_shift(None, shift["id"])
    assert Application.objects.get().status == "cancelled"
    body = {"paid_minutes": 60, "note": "Worked before the suspension"}
    ops.call("post", f"/ops/applications/{pk}/attendance/", body, 200)
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 20_000


def test_interrupted_rejection_can_be_repeated(student, ops, booking, monkeypatch):
    accept_booking(ops, student, booking["id"])
    with monkeypatch.context() as patch:
        patch.setattr(verification, "release_upcoming_work", lambda *args: None)
        ops.call("post", f"/ops/kyc/{student.user.pk}/reject/", {"note": "Fake"}, 200)
    assert Booking.objects.get().status == "accepted"
    ops.call("post", f"/ops/kyc/{student.user.pk}/reject/", {"note": "Fake"}, 200)
    assert Booking.objects.get().status == "requested"


def test_alerts_survive_a_cache_outage(settings, mailoutbox, monkeypatch):
    settings.ADMINS = ["ops@example.com"]

    class Down:
        def add(self, *args):
            raise ConnectionError

    monkeypatch.setattr(observability, "cache", Down())
    record = logging.LogRecord("x", logging.ERROR, "", 1, "Broken", (), None)
    observability.AlertHandler().emit(record)
    assert len(mailoutbox) == 1


def test_suspended_customer_receives_no_student(customer, student, ops, booking):
    accept_booking(ops, student, booking["id"])
    ops.call("post", f"/ops/users/{customer.user.pk}/active/", SUSPEND, 200)
    student.call("post", f"/bookings/{booking['id']}/check-in/", expect=409)
    assert Booking.objects.get().status == "cancelled"
    assert student.user.notifications.filter(title="Booking cancelled").exists()


def test_late_suspension_still_blocks_check_in(customer, student, ops, booking):
    accept_booking(ops, student, booking["id"])
    now = timezone.now()
    Booking.objects.update(starts_at=now - timedelta(minutes=5), ends_at=now + timedelta(hours=1))
    ops.call("post", f"/ops/users/{customer.user.pk}/active/", SUSPEND, 200)
    student.call("post", f"/bookings/{booking['id']}/check-in/", expect=409)
    assert Booking.objects.get().status == "accepted"


def test_late_check_in_cannot_claim_full_pay(student, ops, booking):
    accept_booking(ops, student, booking["id"])
    now = timezone.now()
    Booking.objects.update(
        starts_at=now - timedelta(minutes=89), ends_at=now + timedelta(minutes=1)
    )
    student.call("post", f"/bookings/{booking['id']}/check-in/", expect=200)
    student.call("post", f"/bookings/{booking['id']}/check-out/", expect=409)
    Booking.objects.update(checked_in_at=now - timedelta(minutes=80))
    student.call("post", f"/bookings/{booking['id']}/check-out/", expect=200)


def test_deleting_an_account_keeps_the_sms_limit(db, settings):
    settings.OTP_RESEND_SECONDS, settings.OTP_MAX_PER_DAY = 0, 2
    phone = "+9779800000001"
    for _ in range(2):
        user, _created = services.verify_otp(phone, services.request_otp(phone), role="customer")
        deletion.delete_account(user)
    with pytest.raises(services.Throttled):
        services.request_otp(phone)
    assert purge_old_codes() == 0
    OtpChallenge.objects.update(created_at=timezone.now() - timedelta(days=3))
    assert purge_old_codes() == 2


def test_ledger_mistakes_can_be_corrected(booking, ops):
    def pay(amount, reference, expect=201, **extra):
        body = {"booking": booking["id"], "method": "cash", "amount_paisa": amount}
        return ops.call("post", "/ops/payments/", {**body, "reference": reference, **extra}, expect)

    def reverse(entry, expect=201):
        path = f"/ops/payments/{entry['id']}/reverse/"
        return ops.call("post", path, {"note": "Mistake"}, expect)

    typo = pay(100, "R-77")
    pay(100, "R-77", 409)
    reverse(typo)
    pay(60_000, "R-77")
    pay(1, "R-77", 409)
    ops.call("post", f"/ops/bookings/{booking['id']}/cancel/", {"note": "x"}, 200)
    refund = pay(60_000, "F-1", kind="refund")
    undo = reverse(refund)
    reverse(refund, 409)
    reverse(undo, 409)
    detail = ops.call("get", f"/ops/bookings/{booking['id']}/", expect=200)
    assert detail["paid_paisa"] == 60_000
    report = ops.call("get", "/ops/reports/reconciliation/", expect=200)
    assert report["is_balanced"] and report["refunds_owed_paisa"] == 60_000


def test_signed_links_never_reach_the_logs():
    args = ("Not Found", "/api/v1/kyc/files/SECRET-token:1/")
    record = logging.LogRecord("django.request", logging.WARNING, "", 1, "%s: %s", args, None)
    assert RedactSignedLinks().filter(record)
    assert record.getMessage() == "Not Found: /api/v1/kyc/files/[redacted]/"


def test_correction_respects_headcount(make_user, business, shift, ops):
    first, second = make_user("student", verified=True), make_user("student", verified=True)
    absent = approve(business, first, shift)
    waiting = second.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    move_shift(shift["id"], -60, 60)
    business.call("post", f"/business/applications/{absent}/no-show/", expect=200)
    business.call("post", f"/business/applications/{waiting}/approve/", expect=200)
    body = {"paid_minutes": 60, "note": "Was there"}
    ops.call("post", f"/ops/applications/{absent}/attendance/", body, 409)


def test_reverified_student_can_apply_again(student, shift, ops):
    path = f"/shifts/{shift['id']}/apply/"
    student.call("post", path, expect=201)
    ops.call("post", f"/ops/users/{student.user.pk}/active/", SUSPEND, 200)
    ops.call("post", f"/ops/users/{student.user.pk}/active/", {**SUSPEND, "is_active": True}, 200)
    student.call("post", path, expect=201)


def overlap(monkeypatch, module, name, work, decision):
    """Run `decision` while `work` is paused just after its call to `name`."""
    real, reached, results = getattr(module, name), threading.Event(), {}

    def paused(*args, **kwargs):
        if threading.current_thread().name != "work":
            return real(*args, **kwargs)
        if name == "assert_verified_and_of_age":
            reached.set()
            time.sleep(1)
        value = real(*args, **kwargs)
        reached.set()
        time.sleep(1)
        return value

    def run(key, call):
        try:
            results[key] = call()
        except Exception as exc:
            results[key] = exc
        finally:
            connections.close_all()

    monkeypatch.setattr(module, name, paused)
    first = threading.Thread(target=run, args=("work", work), name="work")
    second = threading.Thread(target=run, args=("decision", decision))
    first.start()
    assert reached.wait(10)
    second.start()
    first.join(20)
    second.join(20)
    return results


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize("step", ["accept", "start"])
def test_suspension_does_not_deadlock(step, student, ops, booking, monkeypatch):
    pk = booking["id"]
    ops.call("post", f"/ops/bookings/{pk}/assign/", {"student": student.user.pk}, 200)
    if step == "start":
        bookings.accept(pk, student.user)
    name = "assert_verified_and_of_age" if step == "start" else "lock_eligible_student"
    path = f"/api/v1/ops/users/{student.user.pk}/active/"
    results = overlap(
        monkeypatch,
        bookings,
        name,
        lambda: getattr(bookings, step)(pk, student.user),
        lambda: ops.post(path, SUSPEND, format="json").status_code,
    )
    assert results["decision"] == 200 and not isinstance(results["work"], Exception), results
    expected = "in_progress" if step == "start" else "requested"
    assert Booking.objects.get().status == expected


@pytest.mark.django_db(transaction=True)
def test_rejection_waits_for_an_assignment(student, ops, booking, monkeypatch):
    results = overlap(
        monkeypatch,
        bookings,
        "lock_eligible_student",
        lambda: bookings.assign(booking["id"], ops.user, student.user.pk),
        lambda: verification.review(ops.user, student.user, False, "Fake"),
    )
    assert not any(isinstance(value, Exception) for value in results.values()), results
    assert Booking.objects.get().student is None


@pytest.mark.django_db(transaction=True)
def test_rejection_waits_for_a_shift_approval(student, business, ops, shift, monkeypatch):
    pk = student.call("post", f"/shifts/{shift['id']}/apply/", expect=201)["id"]
    results = overlap(
        monkeypatch,
        staffing,
        "lock_eligible_student",
        lambda: staffing.decide(business.user, pk, True),
        lambda: verification.review(ops.user, student.user, False, "Fake"),
    )
    assert not any(isinstance(value, Exception) for value in results.values()), results
    assert Application.objects.get().status == "cancelled"


def test_sign_out_also_ends_a_token_refreshed_at_the_same_moment(anon, customer):
    old = str(tokens.issue(customer.user))
    fresh = str(tokens.rotate(old))
    anon.call("post", "/auth/logout/", {"refresh": old}, 204)
    anon.call("post", "/auth/refresh/", {"refresh": fresh}, 401)


def test_sign_out_leaves_other_devices_signed_in(anon, customer):
    here, elsewhere = str(tokens.issue(customer.user)), str(tokens.issue(customer.user))
    anon.call("post", "/auth/logout/", {"refresh": here}, 204)
    anon.call("post", "/auth/refresh/", {"refresh": elsewhere}, 200)


@pytest.mark.parametrize(
    ("paisa", "text"), [(150_000, "NPR 1,500"), (1234, "NPR 12.34"), (5, "NPR 0.05"), (-1, "NPR 0")]
)
def test_messages_show_rupees(paisa, text):
    assert npr(paisa) == text


def test_health_check_works_by_ip_over_http(client, db, settings, monkeypatch):
    settings.ALLOWED_HOSTS, settings.SECURE_SSL_REDIRECT = ["api.example.com"], True
    assert client.get("/api/v1/health/", headers={"host": "10.0.0.7"}).json() == {"status": "ok"}
    assert client.get("/api/v1/me/", headers={"host": "10.0.0.7"}).status_code == 400

    class Down:
        def cursor(self):
            raise OperationalError

    monkeypatch.setattr(middleware, "connection", Down())
    assert client.get("/api/v1/health/").status_code == 503
