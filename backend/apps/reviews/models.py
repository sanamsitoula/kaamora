from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.payments.models import exactly_one


class Review(models.Model):
    booking = models.ForeignKey(
        "bookings.Booking", on_delete=models.PROTECT, related_name="reviews"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reviews_written"
    )
    subject = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reviews_received"
    )
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.UniqueConstraint(fields=["booking", "author"], name="one_review_each"),
            models.CheckConstraint(condition=Q(rating__range=(1, 5)), name="rating_1_to_5"),
        ]

    def __str__(self):
        return f"{self.rating}/5 on booking {self.booking_id}"


class Dispute(models.Model):
    class Status(models.TextChoices):
        OPEN = "open"
        RESOLVED = "resolved"

    booking = models.ForeignKey(
        "bookings.Booking", on_delete=models.PROTECT, null=True, related_name="disputes"
    )
    shift = models.ForeignKey(
        "staffing.Shift", on_delete=models.PROTECT, null=True, related_name="disputes"
    )
    raised_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="disputes"
    )
    reason = models.TextField(max_length=2000)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.OPEN)
    resolution = models.TextField(max_length=2000, blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            exactly_one("booking", "shift", "dispute_has_one_subject"),
            models.UniqueConstraint(
                fields=["booking", "raised_by"],
                condition=Q(status="open"),
                name="one_open_booking_dispute",
            ),
            models.UniqueConstraint(
                fields=["shift", "raised_by"],
                condition=Q(status="open"),
                name="one_open_shift_dispute",
            ),
        ]

    def __str__(self):
        return f"Dispute {self.pk} ({self.status})"
