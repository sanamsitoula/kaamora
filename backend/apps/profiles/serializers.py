from datetime import date

from django.utils import timezone
from rest_framework import serializers

from .models import Availability, BusinessProfile, CustomerProfile, StudentProfile

VERIFICATION_FIELDS = ["verification_status", "verification_note"]


class LockedFieldsMixin:
    """Reject edits to what operations checked against the KYC documents."""

    locked_fields: tuple[str, ...] = ()

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance and self.instance.is_locked:
            changed = [
                name
                for name in self.locked_fields
                if name in attrs and attrs[name] != getattr(self.instance, name)
            ]
            if changed:
                raise serializers.ValidationError(
                    {name: ["Locked during and after verification."] for name in changed}
                )
        return attrs


class StudentProfileSerializer(LockedFieldsMixin, serializers.ModelSerializer):
    locked_fields = ("date_of_birth", "college")

    class Meta:
        model = StudentProfile
        fields = ["date_of_birth", "college", "bio", "skills", "zones", *VERIFICATION_FIELDS]
        read_only_fields = VERIFICATION_FIELDS

    def validate_date_of_birth(self, value):
        if value and not date(1940, 1, 1) <= value <= timezone.localdate():
            raise serializers.ValidationError("Enter a real date of birth.")
        return value


class CustomerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerProfile
        fields = ["default_address", "default_zone"]


class BusinessProfileSerializer(LockedFieldsMixin, serializers.ModelSerializer):
    locked_fields = ("business_name", "registration_number")

    class Meta:
        model = BusinessProfile
        fields = ["business_name", "registration_number", "address", *VERIFICATION_FIELDS]
        read_only_fields = VERIFICATION_FIELDS


class AvailabilitySerializer(serializers.ModelSerializer):
    weekday = serializers.IntegerField(min_value=0, max_value=6, help_text="0 is Monday.")

    class Meta:
        model = Availability
        fields = ["id", "weekday", "start_time", "end_time"]

    def validate(self, attrs):
        if attrs["end_time"] <= attrs["start_time"]:
            raise serializers.ValidationError({"end_time": ["Must be after the start time."]})
        clash = Availability.objects.filter(
            student=self.context["request"].user,
            weekday=attrs["weekday"],
            start_time__lt=attrs["end_time"],
            end_time__gt=attrs["start_time"],
        )
        if clash.exists():
            raise serializers.ValidationError("This overlaps a slot you already have.")
        return attrs
