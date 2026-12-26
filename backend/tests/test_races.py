"""Real threads against real PostgreSQL locks."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from django.db import connections

from apps.accounts.tokens import issue
from apps.bookings.models import Booking

pytestmark = pytest.mark.django_db(transaction=True)


def together(*calls):
    def run(call):
        try:
            return call()
        finally:
            connections.close_all()

    with ThreadPoolExecutor(len(calls)) as pool:
        return sorted(r.status_code for r in pool.map(run, calls))


def test_student_cannot_be_assigned_twice_at_once(customer, booking_data, ops, student):
    ids = [customer.call("post", "/bookings/", booking_data, 201)["id"] for _ in range(4)]
    body = {"student": student.user.pk}
    codes = together(
        *[
            lambda pk=pk: ops.post(f"/api/v1/ops/bookings/{pk}/assign/", body, format="json")
            for pk in ids
        ]
    )
    assert codes == [200, 409, 409, 409]


def test_parallel_payments_cannot_exceed_the_price(completed, ops):
    codes = together(
        *[
            lambda n=n: ops.post(
                "/api/v1/ops/payments/",
                {
                    "booking": completed["id"],
                    "method": "cash",
                    "amount_paisa": 40_000,
                    "reference": f"C{n}",
                },
                format="json",
            )
            for n in range(4)
        ]
    )
    assert codes == [201, 409, 409, 409]


def test_parallel_otp_requests_send_one_code(anon):
    codes = together(
        *[lambda: anon.post("/api/v1/auth/otp/request/", {"phone": "9841234567"}, format="json")]
        * 4
    )
    assert codes == [202, 429, 429, 429]


def test_a_refresh_token_works_only_once_in_parallel(anon, customer):
    token = str(issue(customer.user))
    codes = together(
        *[lambda: anon.post("/api/v1/auth/refresh/", {"refresh": token}, format="json")] * 4
    )
    assert codes == [200, 401, 401, 401]


def test_parallel_retries_make_one_booking(customer, booking_data):
    key = {"Idempotency-Key": "7b0c1f0e-6f7b-4f0e-9d5e-0a4f6f1c2d3e"}
    codes = together(
        *[lambda: customer.post("/api/v1/bookings/", booking_data, format="json", headers=key)] * 4
    )
    assert codes == [201] * 4 and Booking.objects.count() == 1


def test_parallel_overlapping_slots(student):
    slot = {"weekday": 1, "start_time": "09:00", "end_time": "12:00"}
    codes = together(
        *[lambda: student.post("/api/v1/profiles/student/availability/", slot, format="json")] * 4
    )
    assert codes == [201, 400, 400, 400]
