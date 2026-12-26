from datetime import date

from django.conf import settings
from django.db import models
from django.utils import timezone


class VerificationStatus(models.TextChoices):
    UNSUBMITTED = "unsubmitted"
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class VerifiedProfile(models.Model):
    """Fields shared by the two profile types that go through KYC."""

    verification_status = models.CharField(
        max_length=12, choices=VerificationStatus.choices, default=VerificationStatus.UNSUBMITTED
    )
    verification_note = models.CharField(max_length=300, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )

    class Meta:
        abstract = True

    @property
    def is_verified(self):
        return self.verification_status == VerificationStatus.APPROVED

    @property
    def is_locked(self):
        """Identity fields cannot change while under review or after approval."""
        return self.verification_status in {
            VerificationStatus.PENDING,
            VerificationStatus.APPROVED,
        }


class StudentProfile(VerifiedProfile):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="student_profile"
    )
    date_of_birth = models.DateField(null=True, blank=True)
    college = models.CharField(max_length=150, blank=True)
    bio = models.TextField(max_length=600, blank=True)
    skills = models.ManyToManyField("catalog.Category", blank=True)
    zones = models.ManyToManyField("catalog.Zone", blank=True)

    def __str__(self):
        return f"Student {self.user_id}"

    def age_on(self, day: date) -> int | None:
        born = self.date_of_birth
        if born is None:
            return None
        return day.year - born.year - ((day.month, day.day) < (born.month, born.day))

    @property
    def age(self):
        return self.age_on(timezone.localdate())


class CustomerProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="customer_profile"
    )
    default_address = models.CharField(max_length=255, blank=True)
    default_zone = models.ForeignKey(
        "catalog.Zone", on_delete=models.SET_NULL, null=True, blank=True
    )

    def __str__(self):
        return f"Customer {self.user_id}"


class BusinessProfile(VerifiedProfile):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="business_profile"
    )
    business_name = models.CharField(max_length=150, blank=True)
    registration_number = models.CharField(max_length=50, blank=True)
    address = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.business_name or f"Business {self.user_id}"


class Availability(models.Model):
    """A weekly slot in Asia/Kathmandu time. Weekday 0 is Monday."""

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="availability"
    )
    weekday = models.PositiveSmallIntegerField()
    start_time = models.TimeField()
    end_time = models.TimeField()

    class Meta:
        ordering = ["weekday", "start_time"]
        constraints = [
            models.CheckConstraint(condition=models.Q(weekday__lte=6), name="weekday_valid"),
            models.CheckConstraint(
                condition=models.Q(end_time__gt=models.F("start_time")),
                name="slot_ends_after_start",
            ),
            models.UniqueConstraint(
                fields=["student", "weekday", "start_time"], name="unique_slot_start"
            ),
        ]

    def __str__(self):
        return f"{self.weekday} {self.start_time}-{self.end_time}"
