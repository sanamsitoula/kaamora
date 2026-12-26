from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Job(models.Model):
    class Status(models.TextChoices):
        OPEN = "open"
        CLOSED = "closed"

    business = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="jobs"
    )
    title = models.CharField(max_length=120)
    description = models.TextField(max_length=3000)
    category = models.ForeignKey("catalog.Category", on_delete=models.PROTECT)
    zone = models.ForeignKey("catalog.Zone", on_delete=models.PROTECT)
    address = models.CharField(max_length=255)
    hourly_pay_paisa = models.PositiveIntegerField()
    is_home_visit = models.BooleanField(default=False)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return self.title


class Shift(models.Model):
    class Status(models.TextChoices):
        OPEN = "open"
        CLOSED = "closed"
        CANCELLED = "cancelled"

    job = models.ForeignKey(Job, on_delete=models.PROTECT, related_name="shifts")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    headcount = models.PositiveSmallIntegerField()
    # Snapshots, so later changes never alter agreed work.
    hourly_pay_paisa = models.PositiveIntegerField()
    commission_bps = models.PositiveIntegerField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    # Set when the shift closes.
    wages_paisa = models.PositiveBigIntegerField(null=True, blank=True)
    commission_paisa = models.PositiveBigIntegerField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["starts_at", "id"]
        indexes = [models.Index(fields=["status", "starts_at"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="shift_ends_after_start"
            ),
            models.CheckConstraint(condition=Q(headcount__gte=1), name="shift_headcount_positive"),
        ]

    def __str__(self):
        return f"Shift {self.pk}"

    @property
    def total_due_paisa(self):
        if self.wages_paisa is None:
            return None
        return self.wages_paisa + self.commission_paisa


class Application(models.Model):
    class Status(models.TextChoices):
        APPLIED = "applied"
        APPROVED = "approved"
        REJECTED = "rejected"
        WITHDRAWN = "withdrawn"
        NO_SHOW = "no_show"
        COMPLETED = "completed"
        CANCELLED = "cancelled"

    shift = models.ForeignKey(Shift, on_delete=models.PROTECT, related_name="applications")
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="applications"
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.APPLIED)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    checked_out_at = models.DateTimeField(null=True, blank=True)
    paid_minutes = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.UniqueConstraint(fields=["shift", "student"], name="one_application_per_shift"),
            models.CheckConstraint(
                condition=Q(checked_out_at=None) | Q(checked_out_at__gte=F("checked_in_at")),
                name="check_out_after_check_in",
            ),
        ]

    def __str__(self):
        return f"Application {self.pk} ({self.status})"
