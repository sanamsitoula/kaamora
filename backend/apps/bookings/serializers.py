from datetime import timedelta

from django.utils import timezone
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.catalog.models import Service, Zone

from .models import Booking, BookingEvent

MAX_DURATION_MINUTES = 12 * 60
MAX_DAYS_AHEAD = 90
DURATION_STEP = 30


class PersonSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    full_name = serializers.CharField()
    phone = serializers.CharField(
        required=False, allow_null=True, help_text="Null until the booking is accepted."
    )


class BookingEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookingEvent
        fields = ["from_status", "to_status", "note", "created_at"]
        read_only_fields = fields


class QuoteRequestSerializer(serializers.Serializer):
    service = serializers.PrimaryKeyRelatedField(
        queryset=Service.objects.filter(is_active=True, category__is_active=True)
    )
    duration_minutes = serializers.IntegerField(min_value=30, max_value=MAX_DURATION_MINUTES)

    def validate(self, attrs):
        if attrs["duration_minutes"] % DURATION_STEP:
            raise serializers.ValidationError(
                {"duration_minutes": [f"Use steps of {DURATION_STEP} minutes."]}
            )
        minimum = attrs["service"].min_duration_minutes
        if attrs["duration_minutes"] < minimum:
            raise serializers.ValidationError(
                {"duration_minutes": [f"This service needs at least {minimum} minutes."]}
            )
        return attrs


class QuoteSerializer(serializers.Serializer):
    price_paisa = serializers.IntegerField()


class BookingCreateSerializer(QuoteRequestSerializer):
    zone = serializers.PrimaryKeyRelatedField(queryset=Zone.objects.filter(is_active=True))
    address = serializers.CharField(max_length=255)
    notes = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    starts_at = serializers.DateTimeField()

    def validate_starts_at(self, value):
        now = timezone.now()
        if not now < value <= now + timedelta(days=MAX_DAYS_AHEAD):
            raise serializers.ValidationError(f"Choose a time in the next {MAX_DAYS_AHEAD} days.")
        return value


class BookingSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source="service.name", read_only=True)
    zone_name = serializers.CharField(source="zone.name", read_only=True)
    address = serializers.SerializerMethodField(
        help_text="The student sees it only while the booking is accepted or in progress."
    )
    customer = serializers.SerializerMethodField()
    student = serializers.SerializerMethodField()
    price_paisa = serializers.SerializerMethodField(help_text="Hidden from the student.")
    payout_paisa = serializers.SerializerMethodField(help_text="Shown to the student only.")
    due_paisa = serializers.SerializerMethodField(
        help_text="Final bill. Differs from the price after cancellation or settlement."
    )
    paid_paisa = serializers.SerializerMethodField(help_text="Received so far, net of refunds.")
    has_reviewed = serializers.SerializerMethodField()
    events = BookingEventSerializer(many=True, read_only=True)

    CONTACT_STATUSES = {Booking.Status.ACCEPTED, Booking.Status.IN_PROGRESS}

    class Meta:
        model = Booking
        fields = [
            "id",
            "status",
            "service",
            "service_name",
            "zone",
            "zone_name",
            "address",
            "notes",
            "starts_at",
            "ends_at",
            "duration_minutes",
            "is_home_visit",
            "customer",
            "student",
            "price_paisa",
            "due_paisa",
            "payout_paisa",
            "paid_paisa",
            "has_reviewed",
            "events",
            "created_at",
        ]
        read_only_fields = fields

    @property
    def _viewer(self):
        return self.context["request"].user

    def _is_student(self, booking):
        return self._viewer.pk == booking.student_id

    def _person(self, booking, user):
        if user is None:
            return None
        visible = (
            self._viewer.is_staff
            or user.pk == self._viewer.pk
            or booking.status in self.CONTACT_STATUSES
        )
        return {
            "id": user.pk,
            "full_name": user.full_name,
            "phone": user.phone if visible else None,
        }

    def get_address(self, booking) -> str | None:
        if self._is_student(booking) and booking.status not in self.CONTACT_STATUSES:
            return None
        return booking.address

    @extend_schema_field(PersonSerializer)
    def get_customer(self, booking):
        return self._person(booking, booking.customer)

    @extend_schema_field(PersonSerializer(allow_null=True))
    def get_student(self, booking):
        return self._person(booking, booking.student)

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_price_paisa(self, booking):
        return None if self._is_student(booking) else booking.price_paisa

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_due_paisa(self, booking):
        return None if self._is_student(booking) else booking.due_paisa

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_payout_paisa(self, booking):
        if self._is_student(booking) or self._viewer.is_staff:
            return booking.student_payout_paisa
        return None

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_paid_paisa(self, booking):
        if self._is_student(booking):
            return None
        return sum(payment.signed_amount for payment in booking.payments.all())

    def get_has_reviewed(self, booking) -> bool:
        return any(review.author_id == self._viewer.pk for review in booking.reviews.all())


class NoteSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class AssignSerializer(serializers.Serializer):
    student = serializers.IntegerField()


class SettleSerializer(serializers.Serializer):
    price_paisa = serializers.IntegerField(min_value=0, help_text="Final bill to the customer.")
    payout_paisa = serializers.IntegerField(min_value=0, help_text="Final amount for the student.")
    note = serializers.CharField(max_length=300, help_text="Shown to both sides.")


class CandidateSerializer(serializers.Serializer):
    id = serializers.IntegerField(source="user_id")
    full_name = serializers.CharField(source="user.full_name")
    phone = serializers.CharField(source="user.phone")
    serves_zone = serializers.BooleanField()
    has_skill = serializers.BooleanField()
    is_available = serializers.BooleanField()
