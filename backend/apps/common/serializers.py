from rest_framework import serializers

from .models import AuditLog, PlatformConfig


class PlatformConfigSerializer(serializers.ModelSerializer):
    commission_bps = serializers.IntegerField(
        min_value=0, max_value=5_000, help_text="Basis points: 1500 is 15%."
    )

    class Meta:
        model = PlatformConfig
        fields = ["min_hourly_wage_paisa", "commission_bps", "updated_at"]
        read_only_fields = ["updated_at"]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="")

    class Meta:
        model = AuditLog
        fields = ["id", "actor_name", "action", "target_type", "target_id", "data", "created_at"]
        read_only_fields = fields


class SummarySerializer(serializers.Serializer):
    pending_kyc = serializers.IntegerField()
    unassigned_bookings = serializers.IntegerField()
    active_bookings = serializers.IntegerField()
    completed_bookings = serializers.IntegerField()
    open_shifts = serializers.IntegerField()
    pending_payouts = serializers.IntegerField()
    open_disputes = serializers.IntegerField()


class AppVersionSerializer(serializers.Serializer):
    minimum_version = serializers.CharField()
    latest_version = serializers.CharField()
    store_url = serializers.CharField(allow_blank=True)
    privacy_policy_url = serializers.CharField(allow_blank=True)


class HealthSerializer(serializers.Serializer):
    status = serializers.CharField()
