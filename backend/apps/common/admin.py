"""Read-only Django admin for inspection.

Money, KYC and status changes go through the services so that every rule and
audit entry applies. Only staff accounts are managed here.
"""

from django.apps import apps
from django.contrib import admin


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


INSPECTABLE = [
    "common.AuditLog",
    "common.PlatformConfig",
    "catalog.Zone",
    "catalog.Category",
    "catalog.Service",
    "bookings.Booking",
    "bookings.BookingEvent",
    "staffing.Job",
    "staffing.Shift",
    "staffing.Application",
    "payments.Payment",
    "payments.Payout",
    "reviews.Review",
    "reviews.Dispute",
]
for label in INSPECTABLE:
    admin.site.register(apps.get_model(label), ReadOnlyAdmin)
