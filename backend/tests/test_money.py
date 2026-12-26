import pytest

from apps.common.models import AuditLog
from apps.payments.models import Payout
from apps.payments.pricing import booking_amounts, shift_wage, student_hourly_paisa

pytestmark = pytest.mark.django_db


EMPTY = {
    "billed_paisa": 0,
    "received_paisa": 0,
    "receivable_paisa": 0,
    "refunds_owed_paisa": 0,
    "prepaid_paisa": 0,
    "commission_paisa": 0,
    "payouts_paid_paisa": 0,
    "payouts_pending_paisa": 0,
    "cash_held_paisa": 0,
    "is_balanced": True,
    "exceptions": [],
}


def report(ops):
    return ops.call("get", "/ops/reports/reconciliation/", expect=200)


def settle(ops, booking, price, payout, expect=200):
    body = {"price_paisa": price, "payout_paisa": payout, "note": "Agreed by phone"}
    return ops.call("post", f"/ops/bookings/{booking['id']}/settle/", body, expect)


def pay(ops, amount, expect=201, ref="R1", **extra):
    data = {"method": "esewa", "amount_paisa": amount, "reference": ref, **extra}
    return ops.call("post", "/ops/payments/", data, expect)


def payout_path(student):
    return f"/ops/payouts/{student.call('get', '/payouts/')['results'][0]['id']}/pay/"


def test_rounding_favours_the_worker():
    assert booking_amounts(10_001, 30, 1_500) == (5_001, 750)
    assert shift_wage(10_001, 1) == 167
    assert student_hourly_paisa(10_001, 1_500) == 8_500


def test_every_rupee_reconciles(completed, ops, student):
    pay(ops, 20_000, booking=completed["id"])
    path = payout_path(student)
    ops.call("post", path, {"method": "bank", "reference": "P1"}, 409)
    pay(ops, 40_001, 409, ref="R2", booking=completed["id"])
    pay(ops, 40_000, ref="R2", booking=completed["id"])
    ops.call("post", path, {"method": "bank", "reference": "P1"}, 200)
    ops.call("post", path, {"method": "bank", "reference": "P2"}, 409)
    assert report(ops) == {
        **EMPTY,
        "billed_paisa": 60_000,
        "received_paisa": 60_000,
        "commission_paisa": 9_000,
        "payouts_paid_paisa": 51_000,
        "cash_held_paisa": 9_000,
    }
    assert AuditLog.objects.filter(action__startswith="pay").count() == 3


def test_duplicate_reference_rejected(completed, ops):
    pay(ops, 100, booking=completed["id"])
    pay(ops, 100, 409, booking=completed["id"])


@pytest.mark.parametrize("amount", [0, -5, 1.5, "x"])
def test_bad_amounts(completed, ops, amount):
    pay(ops, amount, 400, booking=completed["id"])


def test_payment_needs_one_subject(completed, ops):
    pay(ops, 100, 400)
    pay(ops, 100, 400, booking=completed["id"], shift=1)
    pay(ops, 100, 404, booking=99999)


def test_refund_only_after_cancellation(booking, ops, customer):
    pk = booking["id"]
    pay(ops, 60_000, booking=pk)
    pay(ops, 100, 409, ref="F1", kind="refund", booking=pk)
    customer.call("post", f"/bookings/{pk}/cancel/", {}, 200)
    pay(ops, 60_001, 409, ref="F1", kind="refund", booking=pk)
    pay(ops, 60_000, ref="F1", kind="refund", booking=pk)
    assert customer.call("get", f"/bookings/{pk}/")["paid_paisa"] == 0


def test_dispute_holds_payout(completed, ops, customer, student, make_user):
    pk = completed["id"]
    pay(ops, 60_000, booking=pk)
    body = {"booking": pk, "reason": "Left early"}
    make_user("customer").call("post", "/disputes/", body, 404)
    dispute = customer.call("post", "/disputes/", body, 201)
    customer.call("post", "/disputes/", body, 409)
    path, payment = payout_path(student), {"method": "bank", "reference": "P1"}
    ops.call("post", path, payment, 409)
    resolve = f"/ops/disputes/{dispute['id']}/resolve/"
    ops.call("post", resolve, {"resolution": "Agreed"}, 200)
    ops.call("post", resolve, {"resolution": "Again"}, 409)
    ops.call("post", path, payment, 200)


def test_reviews(completed, customer, student, make_user):
    body = {"booking": completed["id"], "rating": 5}
    customer.call("post", "/reviews/", body, 201)
    customer.call("post", "/reviews/", body, 409)
    customer.call("post", "/reviews/", {**body, "rating": 6}, 400)
    make_user("customer").call("post", "/reviews/", body, 404)
    student.call("post", "/reviews/", {**body, "rating": 4}, 201)
    assert student.call("get", "/reviews/")["results"][0]["rating"] == 5
    assert customer.call("get", f"/bookings/{completed['id']}/")["has_reviewed"]


def test_cannot_review_unfinished(booking, customer):
    customer.call("post", "/reviews/", {"booking": booking["id"], "rating": 5}, 409)


def test_reports(completed, ops):
    assert ops.call("get", "/ops/reports/summary/")["completed_bookings"] == 1
    assert ops.call("get", "/ops/audit-log/")["count"] >= 1
    assert ops.call("get", "/ops/users/?role=student&search=98")["count"] == 1


def test_dispute_can_end_in_refund_and_no_payout(completed, ops, student, customer):
    pk = completed["id"]
    pay(ops, 60_000, booking=pk)
    settle(ops, completed, 0, 0)
    assert report(ops)["refunds_owed_paisa"] == 60_000
    pay(ops, 60_000, ref="F1", kind="refund", booking=pk)
    ops.call("post", payout_path(student), {"method": "bank", "reference": "P1"}, 409)
    assert report(ops) == EMPTY
    assert customer.call("get", f"/bookings/{pk}/")["due_paisa"] == 0


def test_partial_settlement_and_platform_loss(completed, ops, student):
    pay(ops, 60_000, booking=completed["id"])
    settle(ops, completed, 20_000, 51_000)
    pay(ops, 40_000, ref="F1", kind="refund", booking=completed["id"])
    ops.call("post", payout_path(student), {"method": "bank", "reference": "P1"}, 200)
    result = report(ops)
    assert result["commission_paisa"] == -31_000 and result["is_balanced"]
    # The student is paid, so only the customer's side may still change.
    settle(ops, completed, 0, 0, 409)
    settle(ops, completed, 10_000, 51_000)


def test_settlement_limits(completed, booking, ops):
    settle(ops, completed, 60_001, 0, 409)
    settle(ops, completed, 60_000, 51_001, 409)
    settle(ops, completed, -1, 0, 400)


def test_wrong_entry_is_reversed_once(completed, ops):
    wrong = pay(ops, 60_000, booking=completed["id"])
    path = f"/ops/payments/{wrong['id']}/reverse/"
    entry = ops.call("post", path, {"note": "Wrong booking"}, 201)
    assert entry["kind"] == "reversal" and entry["reverses"] == wrong["id"]
    ops.call("post", path, {"note": "Again"}, 409)
    ops.call("post", f"/ops/payments/{entry['id']}/reverse/", {"note": "x"}, 409)
    assert report(ops)["receivable_paisa"] == 60_000
    pay(ops, 60_000, ref="R2", booking=completed["id"])


def test_prepaid_and_cancelled_money_is_explained(booking, ops, customer):
    pay(ops, 60_000, booking=booking["id"])
    assert report(ops)["prepaid_paisa"] == 60_000
    customer.call("post", f"/bookings/{booking['id']}/cancel/", {}, 200)
    result = report(ops)
    assert (result["prepaid_paisa"], result["refunds_owed_paisa"]) == (0, 60_000)


def test_report_flags_a_payout_that_does_not_match(completed, ops):
    Payout.objects.update(amount_paisa=1)
    result = report(ops)
    assert not result["is_balanced"]
    assert result["exceptions"][0]["id"] == completed["id"]
