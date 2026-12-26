from rest_framework import serializers

from apps.common.models import PlatformConfig
from apps.payments.pricing import student_hourly_paisa

from .models import Category, Service, Zone


class ZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Zone
        fields = ["id", "name", "is_active"]


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "is_active"]


class ServiceSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Service
        fields = [
            "id",
            "category",
            "category_name",
            "name",
            "description",
            "hourly_rate_paisa",
            "min_duration_minutes",
            "is_home_visit",
            "is_active",
        ]

    def validate_hourly_rate_paisa(self, value):
        config = PlatformConfig.load()
        if student_hourly_paisa(value, config.commission_bps) < config.min_hourly_wage_paisa:
            raise serializers.ValidationError(
                "After commission this pays the student less than the legal minimum."
            )
        return value
