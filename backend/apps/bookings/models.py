from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Booking(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "requested"
        ASSIGNED = "assigned"
        ACCEPTED = "accepted"
        IN_PROGRESS = "in_progress"
        COMPLETED = "completed"
        CANCELLED = "cancelled"

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="bookings"
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="gigs",
        null=True,
        blank=True,
    )
    service = models.ForeignKey("catalog.Service", on_delete=models.PROTECT)
    zone = models.ForeignKey("catalog.Zone", on_delete=models.PROTECT)
    address = models.CharField(max_length=255)
    notes = models.TextField(max_length=1000, blank=True)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    duration_minutes = models.PositiveIntegerField()
    is_home_visit = models.BooleanField()
    # Set by the server when the booking is made, and never recalculated.
    price_paisa = models.PositiveIntegerField()
    commission_paisa = models.PositiveIntegerField()
    # The final bill, set when work is completed, settled or cancelled. Commission
    # is negative when operations decide the platform absorbs a loss.
    settled_price_paisa = models.PositiveIntegerField(null=True, blank=True)
    settled_payout_paisa = models.PositiveIntegerField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.REQUESTED)
    idempotency_key = models.UUIDField(null=True, blank=True, editable=False)
    checked_in_at = models.DateTimeField(null=True, blank=True, editable=False)
    reminded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [
            models.Index(fields=["status", "starts_at"]),
            models.Index(fields=["student", "starts_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["customer", "idempotency_key"], name="one_booking_per_key"
            ),
            models.CheckConstraint(
                condition=Q(
                    status__in=["completed", "cancelled"],
                    settled_price_paisa__isnull=False,
                    settled_payout_paisa__isnull=False,
                )
                | Q(
                    status__in=["requested", "assigned", "accepted", "in_progress"],
                    settled_price_paisa=None,
                    settled_payout_paisa=None,
                ),
                name="final_booking_is_settled",
            ),
            models.CheckConstraint(
                condition=Q(commission_paisa__lte=F("price_paisa")), name="commission_within_price"
            ),
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="booking_ends_after_start"
            ),
            models.CheckConstraint(
                condition=Q(status__in=["requested", "cancelled"]) | Q(student__isnull=False),
                name="active_booking_has_student",
            ),
        ]

    def __str__(self):
        return f"Booking {self.pk} ({self.status})"

    @property
    def student_payout_paisa(self):
        if self.settled_payout_paisa is not None:
            return self.settled_payout_paisa
        return self.price_paisa - self.commission_paisa

    @property
    def due_paisa(self):
        if self.settled_price_paisa is not None:
            return self.settled_price_paisa
        return self.price_paisa


class BookingEvent(models.Model):
    """One row per status change, so the history can always be explained."""

    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name="events")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    from_status = models.CharField(max_length=12, blank=True)
    to_status = models.CharField(max_length=12)
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.from_status} to {self.to_status}"
