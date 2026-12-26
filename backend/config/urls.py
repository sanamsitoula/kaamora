from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerSplitView
from rest_framework.permissions import AllowAny

from apps.accounts.lockout import LockoutAdminForm

APPS = [
    "common",
    "accounts",
    "profiles",
    "verification",
    "catalog",
    "bookings",
    "staffing",
    "payments",
    "reviews",
    "notifications",
]

urlpatterns = [
    path("api/v1/", include([path("", include(f"apps.{app}.urls")) for app in APPS])),
]

admin.site.login_form = LockoutAdminForm
if settings.ENABLE_DJANGO_ADMIN:
    urlpatterns.append(path("django-admin/", admin.site.urls))

if settings.EXPOSE_API_DOCS:
    # The split view loads its script from a URL, so the page needs no inline
    # JavaScript and works under the strict Content-Security-Policy.
    public = {"permission_classes": [AllowAny], "authentication_classes": []}
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(**public), name="schema"),
        path(
            "api/docs/",
            SpectacularSwaggerSplitView.as_view(url_name="schema", **public),
            name="docs",
        ),
    ]
