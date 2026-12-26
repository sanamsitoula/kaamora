from rest_framework import serializers

from apps.profiles.models import VerificationStatus

from .models import KycDocument


class KycDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = KycDocument
        fields = ["id", "doc_type", "content_type", "size", "created_at"]
        read_only_fields = fields


class KycUploadSerializer(serializers.Serializer):
    doc_type = serializers.ChoiceField(choices=KycDocument.Type.choices)
    file = serializers.FileField(help_text="JPEG or PNG photo, up to 5 MB.")


class KycStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=VerificationStatus.choices, source="verification_status"
    )
    note = serializers.CharField(source="verification_note")
    submitted_at = serializers.DateTimeField(allow_null=True)
    reviewed_at = serializers.DateTimeField(allow_null=True)


class FileLinkSerializer(serializers.Serializer):
    url = serializers.CharField()
    expires_in = serializers.IntegerField()


class OpsKycSerializer(KycStatusSerializer):
    """One submission as operations sees it, for students and businesses alike."""

    user_id = serializers.IntegerField()
    phone = serializers.CharField(source="user.phone")
    full_name = serializers.CharField(source="user.full_name")
    role = serializers.CharField(source="user.role")
    date_of_birth = serializers.DateField(allow_null=True, default=None)
    age = serializers.IntegerField(allow_null=True, default=None)
    college = serializers.CharField(default="")
    business_name = serializers.CharField(default="")
    registration_number = serializers.CharField(default="")
    documents = KycDocumentSerializer(source="user.kyc_documents", many=True)


class RejectSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=300, help_text="Shown to the applicant.")
