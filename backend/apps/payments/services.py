"""Money records. A subject is the booking or shift that the money is for."""

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import NotFound

from apps.common.exceptions import BusinessRuleError
from apps.common.models import audit
from apps.notifications.services import notify

from .models import Payment, Payout, signed_amount

KIND = Payment.Kind


def npr(paisa):
    """Rupees for messages. Integer arithmetic, so large amounts stay exact."""
    rupees, rest = divmod(max(0, paisa), 100)
    return f"NPR {rupees:,}.{rest:02d}" if rest else f"NPR {rupees:,}"


def set_payout(student, amount_paisa, **subject):
    """Create the payout for finished work, or change one that is not paid yet."""
    payout = Payout.objects.select_for_update().filter(**subject).first()
    if payout is None:
        payout = Payout(student=student, **subject)
    elif payout.status == Payout.Status.PAID:
        if payout.amount_paisa != amount_paisa:
            raise BusinessRuleError("The student has been paid, so their amount cannot change.")
        return payout
    payout.amount_paisa = amount_paisa
    payout.status = Payout.Status.PENDING if amount_paisa else Payout.Status.VOID
    payout.save()
    return payout


def received_paisa(**subject):
    """Money held for one booking or shift: payments minus refunds, less reversals."""
    return Payment.objects.filter(**subject).aggregate(net=Sum(signed_amount(), default=0))["net"]


def lock_subject(booking_id=None, shift_id=None):
    """Lock what the money is for. Returns (lookup, amount due)."""
    from apps.bookings.models import Booking
    from apps.staffing.models import Shift

    model, pk = (Booking, booking_id) if booking_id is not None else (Shift, shift_id)
    subject = model.objects.select_for_update().filter(pk=pk).first()
    if subject is None:
        raise NotFound()
    if model is Booking:
        return {"booking": subject}, subject.due_paisa
    return {"shift": subject}, subject.total_due_paisa or 0


def _insert_payment(**values):
    try:
        with transaction.atomic():
            return Payment.objects.create(**values)
    except IntegrityError as exc:
        raise BusinessRuleError("That reference has already been recorded.") from exc


@transaction.atomic
def record_payment(
    staff, *, kind, method, amount_paisa, reference, note="", booking=None, shift=None
):
    subject, due = lock_subject(booking, shift)
    received = received_paisa(**subject)
    if kind == KIND.PAYMENT and received + amount_paisa > due:
        raise BusinessRuleError(f"Only {npr(due - received)} is still due.")
    if kind == KIND.REFUND and amount_paisa > received - due:
        raise BusinessRuleError(
            f"At most {npr(received - due)} can be refunded. "
            "Settle or cancel the booking first to lower what is due."
        )
    payment = _insert_payment(
        kind=kind,
        method=method,
        amount_paisa=amount_paisa,
        reference=reference,
        note=note,
        recorded_by=staff,
        **subject,
    )
    audit(staff, f"payment.{kind}", payment, amount=amount_paisa, reference=reference)
    return payment


@transaction.atomic
def reverse_payment(staff, payment_id, note):
    """Cancel out a payment or refund that was recorded by mistake."""
    row = Payment.objects.filter(pk=payment_id).values("booking", "shift").first()
    if row is None:
        raise NotFound()
    subject, _ = lock_subject(row["booking"], row["shift"])
    wrong = Payment.objects.get(pk=payment_id)
    if wrong.kind == KIND.REVERSAL:
        raise BusinessRuleError("A reversal cannot be reversed. Record the payment again.")
    if wrong.is_reversed:
        raise BusinessRuleError("This entry is already reversed.")
    if wrong.kind == KIND.PAYMENT and received_paisa(**subject) < wrong.amount_paisa:
        raise BusinessRuleError("Part of this payment has already been refunded.")
    payment = _insert_payment(
        kind=KIND.REVERSAL,
        method=wrong.method,
        amount_paisa=wrong.amount_paisa,
        reference=f"reversal-of-{wrong.pk}",
        note=note,
        reverses=wrong,
        recorded_by=staff,
        **subject,
    )
    wrong.is_reversed = True
    wrong.save(update_fields=["is_reversed"])
    audit(staff, "payment.reversal", payment, amount=wrong.amount_paisa, note=note)
    return payment


def _is_disputed(payout, subject):
    """A student's dispute about a shift holds only that student's payout."""
    from apps.reviews.models import Dispute

    disputes = Dispute.objects.filter(status=Dispute.Status.OPEN, **subject)
    if "shift" in subject:
        business = subject["shift"].job.business_id
        disputes = disputes.filter(raised_by__in=[payout.student_id, business])
    return disputes.exists()


@transaction.atomic
def pay_payout(staff, payout_id, *, method, reference):
    """Mark a payout paid, once the work it covers is paid for and undisputed."""
    row = Payout.objects.filter(pk=payout_id).values("booking", "application__shift").first()
    if row is None:
        raise NotFound()
    subject, due = lock_subject(row["booking"], row["application__shift"])
    payout = Payout.objects.select_for_update().get(pk=payout_id)
    if payout.status != Payout.Status.PENDING:
        raise BusinessRuleError(f"This payout is already {payout.status}.")
    if received_paisa(**subject) < due:
        raise BusinessRuleError("The customer or business has not paid in full yet.")
    if _is_disputed(payout, subject):
        raise BusinessRuleError("An open dispute is holding this payout.")
    payout.status = Payout.Status.PAID
    payout.method = method
    payout.reference = reference
    payout.paid_by = staff
    payout.paid_at = timezone.now()
    try:
        with transaction.atomic():
            payout.save()
    except IntegrityError as exc:
        raise BusinessRuleError("That reference has already been used.") from exc
    audit(staff, "payout.pay", payout, amount=payout.amount_paisa, reference=reference)
    notify(payout.student, "Payout sent", f"{npr(payout.amount_paisa)} is on its way.")
    return payout
