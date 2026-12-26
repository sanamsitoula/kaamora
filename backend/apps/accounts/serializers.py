from rest_framework import serializers

from .models import User, normalize_phone, phone_validator

SELF_SERVICE_ROLES = [(role.value, role.label) for role in User.Role if role is not User.Role.ADMIN]


class PhoneField(serializers.CharField):
    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", 20)
        kwargs.setdefault("help_text", "Nepali mobile, for example 9841234567.")
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        phone = normalize_phone(super().to_internal_value(data))
        phone_validator(phone)
        return phone


class OtpRequestSerializer(serializers.Serializer):
    phone = PhoneField()


class OtpRequestedSerializer(serializers.Serializer):
    message = serializers.CharField()
    expires_in = serializers.IntegerField()
    debug_code = serializers.CharField(
        required=False, help_text="Present only on a development server."
    )


class OtpVerifySerializer(serializers.Serializer):
    phone = PhoneField()
    code = serializers.RegexField(r"^[0-9]{6}$")
    role = serializers.ChoiceField(
        choices=SELF_SERVICE_ROLES, required=False, help_text="Required on first sign-in."
    )
    full_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class StaffLoginSerializer(serializers.Serializer):
    phone = PhoneField()
    password = serializers.CharField(max_length=128, write_only=True, trim_whitespace=False)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "phone", "full_name", "role", "is_staff", "created_at"]
        read_only_fields = ["id", "phone", "role", "is_staff", "created_at"]

    def validate_full_name(self, value):
        """The name was checked against the KYC documents, so it stays as reviewed."""
        user = self.instance
        if user and value != user.full_name:
            for name in ("student_profile", "business_profile"):
                profile = getattr(user, name, None)
                if profile and profile.is_locked:
                    raise serializers.ValidationError("Locked during and after verification.")
        return value


class SessionSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField(
        required=False, help_text="Omitted for browser clients, which get an HttpOnly cookie."
    )
    user = UserSerializer(required=False)
    is_new_user = serializers.BooleanField(required=False)


class RefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField(
        required=False, help_text="Mobile clients only. Browsers send the cookie."
    )


class DeleteAccountSerializer(serializers.Serializer):
    confirm = serializers.BooleanField()

    def validate_confirm(self, value):
        if not value:
            raise serializers.ValidationError("Confirm that you want to delete your account.")
        return value


class OpsUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "phone",
            "full_name",
            "role",
            "is_active",
            "is_staff",
            "last_login",
            "created_at",
        ]
        read_only_fields = fields


class SetActiveSerializer(serializers.Serializer):
    is_active = serializers.BooleanField()
    reason = serializers.CharField(max_length=300)
