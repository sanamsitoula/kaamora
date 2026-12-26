import uuid

from django.conf import settings
from django.db import models


def kyc_path(instance, filename):
    """Random server-chosen name; the client's filename is never used."""
    return f"kyc/{instance.user_id}/{uuid.uuid4().hex}{instance.extension}"


class KycDocument(models.Model):
    class Type(models.TextChoices):
        CITIZENSHIP = "citizenship"
        STUDENT_ID = "student_id"
        PHOTO = "photo"
        BUSINESS_REGISTRATION = "business_registration"
        PAN = "pan"

    EXTENSIONS = {"image/jpeg": ".jpg", "image/png": ".png"}

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="kyc_documents"
    )
    doc_type = models.CharField(max_length=24, choices=Type.choices)
    file = models.FileField(upload_to=kyc_path)
    content_type = models.CharField(max_length=40)
    size = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"{self.doc_type} for user {self.user_id}"

    @property
    def extension(self):
        return self.EXTENSIONS[self.content_type]
