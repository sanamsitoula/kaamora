from rest_framework.exceptions import PermissionDenied

from apps.accounts.models import User

from .models import BusinessProfile, CustomerProfile, StudentProfile

PROFILE_MODELS = {
    User.Role.STUDENT: StudentProfile,
    User.Role.CUSTOMER: CustomerProfile,
    User.Role.BUSINESS: BusinessProfile,
}


def get_profile(user, *, lock=False):
    """Return the caller's profile, creating the empty row on first use."""
    model = PROFILE_MODELS.get(user.role)
    if model is None:
        raise PermissionDenied()
    model.objects.get_or_create(user=user)
    rows = model.objects.select_for_update() if lock else model.objects
    return rows.get(user=user)


def get_kyc_profile(user, *, lock=False):
    if user.role not in {User.Role.STUDENT, User.Role.BUSINESS}:
        raise PermissionDenied("Only students and businesses submit KYC.")
    return get_profile(user, lock=lock)
