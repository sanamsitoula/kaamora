from django.conf import settings
from django.core import signing
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.bookings.release import release_upcoming_work
from apps.common.exceptions import BusinessRuleError
from apps.common.models import audit
from apps.notifications.services import notify
from apps.profiles.models import VerificationStatus
from apps.profiles.services import get_kyc_profile

from .files import clean_upload
from .models import KycDocument

LINK_SALT = "kyc-file-link"
Type = KycDocument.Type
REQUIRED_DOCUMENTS = {
    User.Role.STUDENT: {Type.CITIZENSHIP, Type.STUDENT_ID},
    User.Role.BUSINESS: {Type.BUSINESS_REGISTRATION},
}
REQUIRED_FIELDS = {
    User.Role.STUDENT: ("date_of_birth", "college"),
    User.Role.BUSINESS: ("business_name", "registration_number"),
}


def add_document(user, doc_type, upload):
    content, content_type = clean_upload(upload)
    with transaction.atomic():
        profile = get_kyc_profile(user, lock=True)
        if profile.is_locked:
            raise BusinessRuleError("Documents cannot change during or after verification.")
        if user.kyc_documents.count() >= settings.KYC_MAX_DOCUMENTS:
            raise BusinessRuleError("Delete an old document before adding another.")
        document = KycDocument(
            user=user, doc_type=doc_type, content_type=content_type, size=content.size
        )
        document.file.save("upload", content, save=False)
        document.save()
    return document


@transaction.atomic
def delete_document(user, document):
    if get_kyc_profile(user, lock=True).is_locked:
        raise BusinessRuleError("Documents cannot change during or after verification.")
    storage, name = document.file.storage, document.file.name
    audit(user, "kyc.delete_document", document, doc_type=document.doc_type)
    document.delete()
    transaction.on_commit(lambda: storage.delete(name))


@transaction.atomic
def submit(user):
    profile = get_kyc_profile(user, lock=True)
    if profile.is_locked:
        raise BusinessRuleError("Your verification is already submitted.")
    missing = [f for f in REQUIRED_FIELDS[user.role] if not getattr(profile, f)]
    uploaded = set(user.kyc_documents.values_list("doc_type", flat=True))
    missing += sorted(REQUIRED_DOCUMENTS[user.role] - uploaded)
    if not user.full_name:
        missing.append("full_name")
    if missing:
        raise BusinessRuleError(f"Still needed: {', '.join(missing).replace('_', ' ')}.")
    profile.verification_status = VerificationStatus.PENDING
    profile.verification_note = ""
    profile.submitted_at = timezone.now()
    profile.save()
    return profile


def review(staff, user, approve, note=""):
    profile = _record_decision(staff, user, approve, note)
    # After the commit: work is locked before users everywhere else.
    if not approve:
        release_upcoming_work(user, staff, "Verification withdrawn")
    return profile


@transaction.atomic
def _record_decision(staff, user, approve, note):
    # Waits for any assignment in progress, so the release that follows sees it.
    User.objects.select_for_update(no_key=True).get(pk=user.pk)
    profile = get_kyc_profile(user, lock=True)
    if approve and profile.verification_status != VerificationStatus.PENDING:
        raise BusinessRuleError("Only a pending submission can be approved.")
    if not approve and profile.verification_status == VerificationStatus.REJECTED:
        # Rejecting again lets the caller finish an interrupted release of work.
        return profile
    if not approve and not profile.is_locked:
        raise BusinessRuleError("Only a pending or approved account can be rejected.")
    profile.verification_status = (
        VerificationStatus.APPROVED if approve else VerificationStatus.REJECTED
    )
    profile.verification_note = note
    profile.reviewed_at = timezone.now()
    profile.reviewed_by = staff
    profile.save()
    audit(staff, "kyc.approve" if approve else "kyc.reject", user, note=note)
    if approve:
        notify(user, "Verification approved", "You can now take work on KaamSathi.")
    else:
        notify(user, "Verification not approved", note)
    return profile


def make_link_token(document, viewer):
    return signing.dumps({"doc": document.pk, "viewer": viewer.pk}, salt=LINK_SALT)


def resolve_link_token(token):
    """Return the document for a live link, or None. Access is checked again here."""
    try:
        payload = signing.loads(token, salt=LINK_SALT, max_age=settings.KYC_LINK_TTL_SECONDS)
    except signing.BadSignature:
        return None
    document = KycDocument.objects.filter(pk=payload["doc"]).first()
    viewer = User.objects.filter(pk=payload["viewer"], is_active=True).first()
    if document is None or viewer is None:
        return None
    if not viewer.is_staff and document.user_id != viewer.pk:
        return None
    return document
