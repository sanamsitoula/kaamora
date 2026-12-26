from django.conf import settings
from django.db import models
from django.db.models import Q


def exactly_one(first, second, name):
    return models.CheckConstraint(
        condition=Q(**{f"{first}__isnull": False, f"{second}__isnull": True})
        | Q(**{f"{first}__isnull": True, f"{second}__isnull": False}),
        name=name,
    )


class Payment(models.Model):
    """Money received from, or refunded to, a customer or business. Never edited.

    A mistake is corrected by a reversal entry that points at the wrong one. The
    wrong entry is then marked, which frees its receipt number for the right one.
    """

    class Kind(models.TextChoices):
        PAYMENT = "payment"
        REFUND = "refund"
        REVERSAL = "reversal"

    class Method(models.TextChoices):
        CASH = "cash"
        BANK = "bank"
        ESEWA = "esewa"
        KHALTI = "khalti"

    booking = models.ForeignKey(
        "bookings.Booking", on_delete=models.PROTECT, null=True, related_name="payments"
    )
    shift = models.ForeignKey(
        "staffing.Shift", on_delete=models.PROTECT, null=True, related_name="payments"
    )
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.PAYMENT)
    method = models.CharField(max_length=8, choices=Method.choices)
    amount_paisa = models.PositiveBigIntegerField()
    reference = models.CharField(max_length=100)
    reverses = models.OneToOneField(
        "self", on_delete=models.PROTECT, null=True, related_name="reversed_by"
    )
    is_reversed = models.BooleanField(default=False, editable=False)
    note = models.CharField(max_length=300, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            exactly_one("booking", "shift", "payment_has_one_subject"),
            models.CheckConstraint(condition=Q(amount_paisa__gt=0), name="payment_positive"),
            models.CheckConstraint(
                condition=Q(kind="reversal", reverses__isnull=False)
                | (~Q(kind="reversal") & Q(reverses=None)),
                name="reversal_points_at_payment",
            ),
            # Also makes a double-submitted form harmless.
            models.UniqueConstraint(
                fields=["method", "reference"],
                condition=Q(is_reversed=False),
                name="unique_payment_ref",
            ),
        ]

    def __str__(self):
        return f"{self.kind} {self.reference}"

    @property
    def signed_amount(self):
        """Effect on money held. A reversal undoes the entry it points at."""
        if self.kind == self.Kind.REVERSAL:
            return -self.reverses.signed_amount
        return self.amount_paisa if self.kind == self.Kind.PAYMENT else -self.amount_paisa


def signed_amount():
    """The same rule as `Payment.signed_amount`, for database sums."""
    adds = Q(kind=Payment.Kind.PAYMENT)
    adds |= Q(kind=Payment.Kind.REVERSAL, reverses__kind=Payment.Kind.REFUND)
    return models.Case(
        models.When(adds, then=models.F("amount_paisa")),
        default=-models.F("amount_paisa"),
        output_field=models.BigIntegerField(),
    )


class Payout(models.Model):
    """What one student is owed for one completed booking or shift."""

    class Status(models.TextChoices):
        PENDING = "pending"
        PAID = "paid"
        VOID = "void"

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="payouts"
    )
    booking = models.OneToOneField(
        "bookings.Booking", on_delete=models.PROTECT, null=True, related_name="payout"
    )
    application = models.OneToOneField(
        "staffing.Application", on_delete=models.PROTECT, null=True, related_name="payout"
    )
    amount_paisa = models.PositiveBigIntegerField()
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PENDING)
    method = models.CharField(max_length=8, choices=Payment.Method.choices, null=True)
    reference = models.CharField(max_length=100, blank=True)
    paid_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            exactly_one("booking", "application", "payout_has_one_subject"),
            models.UniqueConstraint(
                fields=["method", "reference"],
                condition=Q(status="paid"),
                name="unique_payout_ref",
            ),
        ]

    def __str__(self):
        return f"Payout {self.pk} ({self.status})"
