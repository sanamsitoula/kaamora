from apps.accounts.models import User


def release_upcoming_work(user, staff, note):
    """Undo future work when an account may no longer take part in it.

    Call this after the decision has committed. Each booking or shift is released
    in its own transaction, so running it again is safe.
    """
    from apps.staffing.services import release_business_shifts
    from apps.staffing.services import release_student as release_shifts

    from .services import release_customer
    from .services import release_student as release_bookings

    if user.role == User.Role.STUDENT:
        release_bookings(user, staff, note)
        release_shifts(user)
    elif user.role == User.Role.BUSINESS:
        release_business_shifts(user, staff)
    elif user.role == User.Role.CUSTOMER:
        release_customer(user, staff, note)
