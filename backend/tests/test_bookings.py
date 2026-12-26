from datetime import date, timedelta

import pytest
from django.utils import timezone

from apps.bookings.models import Booking, BookingEvent
from apps.common.models import PlatformConfig
from apps.notifications.tasks import send_booking_reminders

pytestmark = pytest.mark.django_db


def assign(ops, booking, student, expect=200):
    data = {"student": student.user.pk}
    return ops.call("post", f"/ops/bookings/{booking['id']}/assign/", data, expect)


def test_happy_path_is_logged(completed, customer, student):
    seen = customer.call("get", f"/bookings/{completed['id']}/", expect=200)
    assert [e["to_status"] for e in seen["events"]] == [
        "requested",
        "assigned",
        "accepted",
        "in_progress",
        "completed",
    ]
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 51_000


def test_server_sets_the_price(customer, booking_data):
    body = customer.call(
        "post",
        "/bookings/",
        {
            **booking_data,
            "price_paisa": 1,
            "commission_paisa": 0,
            "status": "completed",
        },
        201,
    )
    assert body["price_paisa"] == 60_000 and body["status"] == "requested"
    assert Booking.objects.get().commission_paisa == 9_000
    quote = {"service": booking_data["service"], "duration_minutes": 90}
    assert customer.call("post", "/bookings/quote/", quote, 200) == {"price_paisa": 60_000}


@pytest.mark.parametrize(
    "change",
    [
        {"duration_minutes": 30},
        {"duration_minutes": 95},
        {"duration_minutes": 6000},
        {"starts_at": "2020-01-01T10:00:00Z"},
        {"starts_at": "2099-01-01T10:00:00Z"},
        {"zone": 999},
    ],
)
def test_bad_requests(customer, booking_data, change):
    customer.call("post", "/bookings/", {**booking_data, **change}, 400)


def test_only_customers_book(student, business, booking_data):
    student.call("post", "/bookings/", booking_data, 403)
    business.call("post", "/bookings/", booking_data, 403)


def test_bookings_are_private(booking, make_user, student):
    for client in (make_user("customer"), student):
        client.call("get", f"/bookings/{booking['id']}/", expect=404)
        assert client.call("get", "/bookings/")["count"] == 0
    make_user("customer").call("post", f"/bookings/{booking['id']}/cancel/", {}, 404)
    student.call("post", f"/bookings/{booking['id']}/accept/", expect=404)


def test_each_side_sees_its_own_money_and_contacts(booking, ops, student, customer):
    assign(ops, booking, student)
    path = f"/bookings/{booking['id']}/"
    before = student.call("get", path)
    assert before["price_paisa"] is None and before["payout_paisa"] == 51_000
    assert before["customer"]["phone"] is None and before["address"] is None
    assert customer.call("get", path)["payout_paisa"] is None
    student.call("post", path + "accept/", expect=200)
    after = student.call("get", path)
    assert after["customer"]["phone"] == customer.user.phone and after["address"] == "Street 1"


def test_home_visit_rules(booking, ops, make_user):
    today = timezone.localdate()
    minor = make_user("student", verified=True, born=date(today.year - 17, 1, 1))
    assert "18" in assign(ops, booking, minor, 409)["error"]["message"]
    assign(ops, booking, make_user("student"), 409)
    assign(ops, booking, make_user("customer"), 409)


def test_minor_may_do_non_home_work(booking_data, catalog, customer, ops, make_user):
    catalog["service"].is_home_visit = False
    catalog["service"].save()
    booking = customer.call("post", "/bookings/", booking_data, 201)
    born = date(timezone.localdate().year - 17, 1, 1)
    assign(ops, booking, make_user("student", verified=True, born=born))


def test_no_double_booking(customer, booking_data, ops, student):
    first, second = (customer.call("post", "/bookings/", booking_data, 201) for _ in range(2))
    assign(ops, first, student)
    assign(ops, second, student, 409)
    ids = [c["id"] for c in ops.call("get", f"/ops/bookings/{second['id']}/candidates/")]
    assert student.user.pk not in ids


def test_decline_returns_booking_to_pool(booking, ops, student):
    assign(ops, booking, student)
    student.call("post", f"/bookings/{booking['id']}/decline/", {"note": "Exam"}, 204)
    row = Booking.objects.get()
    assert row.status == "requested" and row.student is None
    student.call("get", f"/bookings/{booking['id']}/", expect=404)


def accepted(ops, booking, student):
    assign(ops, booking, student)
    student.call("post", f"/bookings/{booking['id']}/accept/", expect=200)


def move(booking, minutes):
    """Shift the booking so that it starts this many minutes from now."""
    start = timezone.now() + timedelta(minutes=minutes)
    Booking.objects.filter(pk=booking["id"]).update(
        starts_at=start, ends_at=start + timedelta(minutes=90)
    )
    # A check-in that already happened moves along with the booking.
    Booking.objects.filter(pk=booking["id"], checked_in_at__isnull=False).update(
        checked_in_at=start
    )


def test_revoking_or_suspending_a_student_frees_the_booking(
    booking, ops, student, customer, make_user
):
    accepted(ops, booking, student)
    ops.call("post", f"/ops/kyc/{student.user.pk}/reject/", {"note": "Fake"}, 200)
    student.call("get", f"/bookings/{booking['id']}/", expect=404)
    assert customer.call("get", f"/bookings/{booking['id']}/")["status"] == "requested"
    other = make_user("student", verified=True)
    assign(ops, booking, other)
    body = {"is_active": False, "reason": "Fraud"}
    ops.call("post", f"/ops/users/{other.user.pk}/active/", body, 200)
    assert Booking.objects.get().student is None


def test_check_in_rechecks_verification(booking, ops, student):
    accepted(ops, booking, student)
    move(booking, -5)  # Already started, so the rejection leaves it in place.
    ops.call("post", f"/ops/kyc/{student.user.pk}/reject/", {"note": "Fake"}, 200)
    student.call("post", f"/bookings/{booking['id']}/check-in/", expect=409)


def test_cannot_check_out_early(booking, ops, student):
    accepted(ops, booking, student)
    path = f"/bookings/{booking['id']}/"
    student.call("post", path + "check-in/", expect=200)
    student.call("post", path + "check-out/", expect=409)
    move(booking, -70)
    student.call("post", path + "check-out/", expect=409)
    move(booking, -80)
    student.call("post", path + "check-out/", expect=200)


def test_forgotten_check_in_is_settled_not_cancelled(booking, ops, student, customer):
    accepted(ops, booking, student)
    body = {"price_paisa": 60_000, "payout_paisa": 51_000, "note": "Customer confirmed"}
    path = f"/ops/bookings/{booking['id']}/"
    ops.call("post", path + "settle/", body, 409)
    move(booking, -100)
    customer.call("post", f"/bookings/{booking['id']}/cancel/", {}, 409)
    ops.call("post", path + "complete/", expect=409)
    ops.call("post", path + "settle/", body, 200)
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 51_000


def test_half_done_work_is_paid_in_part(booking, ops, student, customer):
    accepted(ops, booking, student)
    student.call("post", f"/bookings/{booking['id']}/check-in/", expect=200)
    ops.call("post", f"/ops/bookings/{booking['id']}/cancel/", {}, 409)
    body = {"price_paisa": 30_000, "payout_paisa": 25_500, "note": "Stopped halfway"}
    ops.call("post", f"/ops/bookings/{booking['id']}/settle/", body, 200)
    assert customer.call("get", f"/bookings/{booking['id']}/")["due_paisa"] == 30_000
    assert student.call("get", "/payouts/")["results"][0]["amount_paisa"] == 25_500


def test_student_sees_address_only_while_confirmed(completed, booking, student):
    assert student.call("get", f"/bookings/{completed['id']}/")["address"] is None


def test_idempotency_key(customer, booking_data, make_user):
    key = {"Idempotency-Key": "7b0c1f0e-6f7b-4f0e-9d5e-0a4f6f1c2d3e"}
    first = customer.call("post", "/bookings/", booking_data, 201, headers=key)
    again = customer.call("post", "/bookings/", booking_data, 201, headers=key)
    assert first["id"] == again["id"]
    changed = {**booking_data, "address": "Street 2"}
    refused = customer.call("post", "/bookings/", changed, 409, headers=key)
    assert refused["error"]["code"] == "idempotency_key_reused"
    other = make_user("customer").call("post", "/bookings/", booking_data, 201, headers=key)
    assert other["id"] != first["id"]
    bad = {"Idempotency-Key": "nope"}
    customer.call("post", "/bookings/", booking_data, 400, headers=bad)


def test_steps_cannot_be_skipped(booking, ops, student, customer):
    assign(ops, booking, student)
    path = f"/bookings/{booking['id']}/"
    student.call("post", path + "check-in/", expect=409)
    student.call("post", path + "check-out/", expect=409)
    customer.call("post", path + "accept/", expect=403)
    student.call("post", path + "cancel/", {}, 403)


def test_check_in_window(booking, ops, student):
    assign(ops, booking, student)
    student.call("post", f"/bookings/{booking['id']}/accept/", expect=200)
    later = timezone.now() + timedelta(hours=5)
    Booking.objects.update(starts_at=later, ends_at=later + timedelta(hours=1))
    student.call("post", f"/bookings/{booking['id']}/check-in/", expect=409)


def test_cancel(booking, customer, ops, student):
    customer.call("post", f"/bookings/{booking['id']}/cancel/", {"note": "Changed plans"}, 200)
    customer.call("post", f"/bookings/{booking['id']}/cancel/", {}, 409)
    assign(ops, booking, student, 409)
    assert BookingEvent.objects.last().note == "Changed plans"


def test_customer_can_cancel_an_unfilled_booking_late(booking, customer):
    move(booking, -10)
    customer.call("post", f"/bookings/{booking['id']}/cancel/", {}, 200)


def test_customer_cannot_cancel_finished_work(completed, customer):
    customer.call("post", f"/bookings/{completed['id']}/cancel/", {}, 409)


def test_raised_minimum_wage_blocks_low_rates(customer, booking_data, ops):
    ops.call("patch", "/ops/config/", {"min_hourly_wage_paisa": 39_000}, 200)
    customer.call("post", "/bookings/", booking_data, 409)
    body = {"category": 1, "name": "Cheap", "hourly_rate_paisa": 39_500}
    body["category"] = ops.call("get", "/ops/categories/")["results"][0]["id"]
    ops.call("post", "/ops/services/", body, 400)
    ops.call("patch", "/ops/config/", {"commission_bps": 9_000}, 400)
    assert PlatformConfig.load().commission_bps == 1_500


def test_reminders_are_sent_once(booking, ops, student, customer):
    assign(ops, booking, student)
    student.call("post", f"/bookings/{booking['id']}/accept/", expect=200)
    assert send_booking_reminders() == 1
    assert send_booking_reminders() == 0
    titles = [n["title"] for n in customer.call("get", "/notifications/")["results"]]
    assert titles.count("Booking reminder") == 1
    customer.call("post", "/notifications/read-all/", expect=204)
    assert customer.call("get", "/notifications/")["results"][0]["read_at"]
