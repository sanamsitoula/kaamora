from datetime import timedelta

from django.utils import timezone
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.catalog.models import Category, Zone

from .models import Application, Job, Shift

MAX_SHIFT = timedelta(hours=12)
MAX_DAYS_AHEAD = 90
MAX_HOURLY_PAY_PAISA = 1_000_000


class JobSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.filter(is_active=True))
    zone = serializers.PrimaryKeyRelatedField(queryset=Zone.objects.filter(is_active=True))
    category_name = serializers.CharField(source="category.name", read_only=True)
    zone_name = serializers.CharField(source="zone.name", read_only=True)
    hourly_pay_paisa = serializers.IntegerField(min_value=1, max_value=MAX_HOURLY_PAY_PAISA)

    class Meta:
        model = Job
        fields = [
            "id",
            "title",
            "description",
            "category",
            "category_name",
            "zone",
            "zone_name",
            "address",
            "hourly_pay_paisa",
            "is_home_visit",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class ShiftCreateSerializer(serializers.Serializer):
    starts_at = serializers.DateTimeField()
    ends_at = serializers.DateTimeField()
    headcount = serializers.IntegerField(min_value=1, max_value=200)

    def validate(self, attrs):
        if attrs["starts_at"] <= timezone.now():
            raise serializers.ValidationError({"starts_at": ["Choose a time in the future."]})
        if attrs["starts_at"] > timezone.now() + timedelta(days=MAX_DAYS_AHEAD):
            raise serializers.ValidationError(
                {"starts_at": [f"Choose a time in the next {MAX_DAYS_AHEAD} days."]}
            )
        length = attrs["ends_at"] - attrs["starts_at"]
        if not timedelta(0) < length <= MAX_SHIFT:
            raise serializers.ValidationError(
                {"ends_at": ["A shift must end after it starts and last at most 12 hours."]}
            )
        return attrs


class ShiftSerializer(serializers.ModelSerializer):
    """What students see while looking for work."""

    job_title = serializers.CharField(source="job.title", read_only=True)
    description = serializers.CharField(source="job.description", read_only=True)
    business_name = serializers.CharField(
        source="job.business.business_profile.business_name", read_only=True
    )
    zone_name = serializers.CharField(source="job.zone.name", read_only=True)
    address = serializers.SerializerMethodField(
        help_text="Null for students until their application is approved."
    )
    is_home_visit = serializers.BooleanField(source="job.is_home_visit", read_only=True)
    approved_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Shift
        fields = [
            "id",
            "job",
            "job_title",
            "description",
            "business_name",
            "zone_name",
            "address",
            "is_home_visit",
            "starts_at",
            "ends_at",
            "headcount",
            "approved_count",
            "hourly_pay_paisa",
            "status",
        ]
        read_only_fields = fields

    def get_address(self, shift) -> str | None:
        return None


class ConfirmedShiftSerializer(ShiftSerializer):
    def get_address(self, shift) -> str | None:
        return shift.job.address


class BusinessShiftSerializer(ConfirmedShiftSerializer):
    """Adds the settlement totals, which only the owning business sees."""

    total_due_paisa = serializers.IntegerField(read_only=True, allow_null=True)
    paid_paisa = serializers.SerializerMethodField()

    class Meta(ShiftSerializer.Meta):
        fields = [
            *ShiftSerializer.Meta.fields,
            "wages_paisa",
            "commission_paisa",
            "total_due_paisa",
            "paid_paisa",
            "closed_at",
        ]
        read_only_fields = fields

    def get_paid_paisa(self, shift) -> int:
        return sum(payment.signed_amount for payment in shift.payments.all())


class ApplicationSerializer(serializers.ModelSerializer):
    """A student's own application."""

    shift = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = [
            "id",
            "status",
            "shift",
            "checked_in_at",
            "checked_out_at",
            "paid_minutes",
            "created_at",
        ]
        read_only_fields = fields

    @extend_schema_field(ShiftSerializer)
    def get_shift(self, application):
        confirmed = application.status == Application.Status.APPROVED
        serializer = ConfirmedShiftSerializer if confirmed else ShiftSerializer
        return serializer(application.shift).data


class CorrectAttendanceSerializer(serializers.Serializer):
    paid_minutes = serializers.IntegerField(min_value=0, max_value=720)
    note = serializers.CharField(max_length=300, help_text="Shown to both sides.")


class ApplicantSerializer(serializers.ModelSerializer):
    """An application as the business sees it. Phone appears once approved."""

    student_id = serializers.IntegerField(read_only=True)
    full_name = serializers.CharField(source="student.full_name", read_only=True)
    college = serializers.CharField(source="student.student_profile.college", read_only=True)
    phone = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = [
            "id",
            "status",
            "student_id",
            "full_name",
            "college",
            "phone",
            "checked_in_at",
            "checked_out_at",
            "paid_minutes",
            "created_at",
        ]
        read_only_fields = fields

    def get_phone(self, application) -> str | None:
        return (
            application.student.phone if application.status == Application.Status.APPROVED else None
        )
