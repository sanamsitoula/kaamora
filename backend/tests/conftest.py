from datetime import date, timedelta

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.bookings.models import Booking
from apps.catalog.models import Category, Service, Zone
from apps.common.models import PlatformConfig
from apps.profiles.models import VerificationStatus
from apps.profiles.services import get_profile

from .contract import assert_matches_schema

API = "/api/v1"


@pytest.fixture(autouse=True)
def isolated(settings, tmp_path):
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
    settings.MEDIA_ROOT = tmp_path
    settings.DEBUG = False
    settings.CLIENT_ORIGINS = {"web": ["http://web.test"], "admin": ["http://admin.test"]}
    settings.CELERY_TASK_ALWAYS_EAGER = True
    cache.clear()
    yield
    cache.clear()


class Client(APIClient):
    """API client with short paths; asserts the status when `expect` is given."""

    def call(self, method, path, data=None, expect=None, **extra):
        extra.setdefault("format", "json")
        response = getattr(self, method)(f"{API}{path}", data, **extra)
        if expect is not None:
            assert response.status_code == expect, (response.status_code, response.data)
        assert_matches_schema(method, f"{API}{path}", response)
        return response.data

    def login(self, user):
        self.force_authenticate(user)
        self.user = user
        return self


@pytest.fixture
def anon():
    return Client()


_phones = iter(range(10_000_000, 99_999_999))


@pytest.fixture
def make_user(db):
    def make(role, verified=False, born=date(2000, 1, 1), **extra):
        phone = f"98{next(_phones)}"
        extra.setdefault("full_name", f"Test {role}")
        if role == "admin":
            user = User.objects.create_superuser(phone, "a-long-test-password", **extra)
        else:
            user = User.objects.create_user(phone, role=role, **extra)
        if role in {"student", "business"}:
            profile = get_profile(user)
            if role == "student":
                profile.date_of_birth, profile.college = born, "TU"
            else:
                profile.business_name, profile.registration_number = "Biz", "R1"
            if verified:
                profile.verification_status = VerificationStatus.APPROVED
            profile.save()
        return Client().login(User.objects.get(pk=user.pk))

    return make


@pytest.fixture
def customer(make_user):
    return make_user("customer")


@pytest.fixture
def student(make_user):
    return make_user("student", verified=True)


@pytest.fixture
def business(make_user):
    return make_user("business", verified=True)


@pytest.fixture
def ops(make_user):
    return make_user("admin")


@pytest.fixture
def catalog(db):
    PlatformConfig.load()
    zone = Zone.objects.create(name="Baneshwor")
    category = Category.objects.create(name="Tutoring")
    service = Service.objects.create(
        category=category, name="Home tutoring", hourly_rate_paisa=40_000
    )
    return {"zone": zone, "category": category, "service": service}


@pytest.fixture
def booking_data(catalog):
    return {
        "service": catalog["service"].pk,
        "zone": catalog["zone"].pk,
        "address": "Street 1",
        "starts_at": (timezone.now() + timedelta(minutes=30)).isoformat(),
        "duration_minutes": 90,
    }


@pytest.fixture
def booking(customer, booking_data):
    return customer.call("post", "/bookings/", booking_data, 201)


@pytest.fixture
def completed(booking, ops, student):
    pk = booking["id"]
    ops.call("post", f"/ops/bookings/{pk}/assign/", {"student": student.user.pk}, 200)
    for step in ("accept", "check-in"):
        student.call("post", f"/bookings/{pk}/{step}/", expect=200)
    now = timezone.now()
    start = now - timedelta(minutes=90)
    Booking.objects.filter(pk=pk).update(starts_at=start, ends_at=now, checked_in_at=start)
    student.call("post", f"/bookings/{pk}/check-out/", expect=200)
    return booking


@pytest.fixture
def job(business, catalog):
    return business.call(
        "post",
        "/business/jobs/",
        {
            "title": "Desk",
            "description": "Greet",
            "category": catalog["category"].pk,
            "zone": catalog["zone"].pk,
            "address": "Thamel",
            "hourly_pay_paisa": 20_000,
        },
        201,
    )


@pytest.fixture
def shift(business, job):
    start = timezone.now() + timedelta(minutes=30)
    return business.call(
        "post",
        f"/business/jobs/{job['id']}/shifts/",
        {
            "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(hours=4)).isoformat(),
            "headcount": 1,
        },
        201,
    )
