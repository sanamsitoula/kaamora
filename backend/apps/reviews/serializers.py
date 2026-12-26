from rest_framework import serializers

from .models import Dispute, Review


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ["id", "booking", "rating", "comment", "created_at"]
        read_only_fields = fields


class ReviewCreateSerializer(serializers.Serializer):
    booking = serializers.IntegerField()
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class DisputeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Dispute
        fields = [
            "id",
            "booking",
            "shift",
            "reason",
            "status",
            "resolution",
            "resolved_at",
            "created_at",
        ]
        read_only_fields = fields


class DisputeCreateSerializer(serializers.Serializer):
    booking = serializers.IntegerField(required=False)
    shift = serializers.IntegerField(required=False)
    reason = serializers.CharField(max_length=2000)

    def validate(self, attrs):
        if ("booking" in attrs) == ("shift" in attrs):
            raise serializers.ValidationError("Give either a booking or a shift.")
        return attrs


class OpsDisputeSerializer(DisputeSerializer):
    raised_by_name = serializers.CharField(source="raised_by.full_name", read_only=True)
    raised_by_phone = serializers.CharField(source="raised_by.phone", read_only=True)
    raised_by_role = serializers.CharField(source="raised_by.role", read_only=True)

    class Meta(DisputeSerializer.Meta):
        fields = [
            *DisputeSerializer.Meta.fields,
            "raised_by_name",
            "raised_by_phone",
            "raised_by_role",
        ]
        read_only_fields = fields


class ResolveSerializer(serializers.Serializer):
    resolution = serializers.CharField(max_length=2000)
