"""Reconciliation: explain every rupee held, and list anything that does not add up."""

from django.db import connection, transaction
from django.db.models import BigIntegerField, F, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Cast, Coalesce, Greatest

from .models import Payment, Payout, signed_amount

ZERO = Value(0, output_field=BigIntegerField())
MAX_EXCEPTIONS = 100


def _net_received(field):
    rows = (
        Payment.objects.filter(**{field: OuterRef("pk")})
        .order_by()
        .values(field)
        .annotate(net=Sum(signed_amount()))
        .values("net")
    )
    return Coalesce(Subquery(rows, output_field=BigIntegerField()), ZERO)


def _payout_total(path):
    rows = (
        Payout.objects.filter(**{path: OuterRef("pk")})
        .order_by()
        .values(path)
        .annotate(total=Sum("amount_paisa"))
        .values("total")
    )
    return Coalesce(Subquery(rows, output_field=BigIntegerField()), ZERO)


def _above_zero(expression):
    return Greatest(expression, ZERO, output_field=BigIntegerField())


def _totals(rows):
    """`rows` carry is-final filtering plus due, owed (to students) and net."""
    return rows.aggregate(
        billed=Sum("due", default=0),
        # Not named "owed": an aggregate must not shadow the annotation it reads.
        student_share=Sum("owed", default=0),
        receivable=Sum(_above_zero(F("due") - F("net")), default=0),
        refunds=Sum(_above_zero(F("net") - F("due")), default=0),
    )


def _subjects():
    from apps.bookings.models import Booking
    from apps.staffing.models import Shift

    bookings = Booking.objects.order_by().annotate(
        net=_net_received("booking"), paid_out=_payout_total("booking")
    )
    shifts = Shift.objects.order_by().annotate(
        net=_net_received("shift"), paid_out=_payout_total("application__shift")
    )
    final_bookings = bookings.filter(settled_price_paisa__isnull=False).annotate(
        due=Cast("settled_price_paisa", BigIntegerField()),
        owed=Cast("settled_payout_paisa", BigIntegerField()),
    )
    final_shifts = shifts.filter(wages_paisa__isnull=False).annotate(
        due=F("wages_paisa") + F("commission_paisa"), owed=F("wages_paisa")
    )
    prepaid = (
        bookings.filter(settled_price_paisa=None).aggregate(total=Sum("net", default=0))["total"]
        + shifts.filter(wages_paisa=None).aggregate(total=Sum("net", default=0))["total"]
    )
    return {"booking": final_bookings, "shift": final_shifts}, prepaid


def _exceptions(final):
    problems = []
    for name, rows in final.items():
        wrong = rows.filter(~Q(owed=F("paid_out")) | Q(net__lt=0))
        for row in wrong.values("pk", "owed", "paid_out", "net")[:MAX_EXCEPTIONS]:
            text = (
                f"Students are owed {row['owed']} but payouts total {row['paid_out']}."
                if row["owed"] != row["paid_out"]
                else f"More was returned than received ({row['net']})."
            )
            problems.append({"subject": name, "id": row["pk"], "problem": text})
    return problems


def _build():
    final, prepaid = _subjects()
    parts = [_totals(rows) for rows in final.values()]
    total = {key: sum(part[key] for part in parts) for key in parts[0]}
    net = Payment.objects.aggregate(net=Sum(signed_amount(), default=0))["net"]
    payouts = Payout.objects.aggregate(
        paid=Sum("amount_paisa", filter=Q(status=Payout.Status.PAID), default=0),
        pending=Sum("amount_paisa", filter=Q(status=Payout.Status.PENDING), default=0),
    )
    problems = _exceptions(final)
    explained = total["billed"] - total["receivable"] + total["refunds"] + prepaid
    return {
        "billed_paisa": total["billed"],
        "received_paisa": net,
        "receivable_paisa": total["receivable"],
        "refunds_owed_paisa": total["refunds"],
        "prepaid_paisa": prepaid,
        "commission_paisa": total["billed"] - total["student_share"],
        "payouts_paid_paisa": payouts["paid"],
        "payouts_pending_paisa": payouts["pending"],
        "cash_held_paisa": net - payouts["paid"],
        "is_balanced": (
            not problems
            and net == explained
            and total["student_share"] == payouts["paid"] + payouts["pending"]
        ),
        "exceptions": problems,
    }


def reconciliation():
    if connection.in_atomic_block:
        return _build()
    with transaction.atomic():
        with connection.cursor() as cursor:
            # One snapshot, so a payment landing midway cannot look like an imbalance.
            cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        return _build()
