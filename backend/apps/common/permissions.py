from rest_framework.permissions import BasePermission


class IsOperations(BasePermission):
    """Operations staff. Every /ops/ endpoint must use this."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_staff)


class _HasRole(BasePermission):
    role = None

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == self.role)


class IsCustomer(_HasRole):
    role = "customer"


class IsStudent(_HasRole):
    role = "student"


class IsBusiness(_HasRole):
    role = "business"
