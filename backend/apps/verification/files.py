"""Upload checks. The declared content type and filename are never trusted."""

import io

from django.conf import settings
from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError

MAX_PIXELS = 40_000_000
FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png"}


def clean_upload(upload):
    """Return (ContentFile, content_type) or raise ValidationError.

    Images are decoded and re-encoded, which drops metadata such as location and
    any payload appended to the file. PDFs are refused: they can carry active
    content that staff would open.
    """
    if upload.size > settings.KYC_MAX_FILE_BYTES:
        raise ValidationError({"file": ["The file is larger than 5 MB."]})
    return _clean_image(upload.read())


def _clean_image(data):
    try:
        image = Image.open(io.BytesIO(data), formats=list(FORMATS))
        if image.width * image.height > MAX_PIXELS:
            raise ValidationError({"file": ["The image is too large."]})
        # Some phones save photos as multi-picture JPEG, which Pillow calls MPO.
        source_format = "JPEG" if image.format == "MPO" else image.format
        image = ImageOps.exif_transpose(image)
        output = io.BytesIO()
        if source_format == "JPEG":
            clean = image.convert("RGB")
            clean.info = {}
            clean.save(output, "JPEG", quality=88)
        else:
            clean = image.convert("RGBA")
            clean.info = {}
            clean.save(output, "PNG")
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError) as exc:
        raise ValidationError({"file": ["Upload a JPEG or PNG photo."]}) from exc
    return ContentFile(output.getvalue(), name="upload"), FORMATS[source_format]
