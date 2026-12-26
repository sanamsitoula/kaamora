"""Development data. Refuses to run when DEBUG is off."""

import secrets
from datetime import date, time, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.bookings.services import create_booking
from apps.catalog.models import Category, Service, Zone
from apps.common.models import PlatformConfig
from apps.profiles.models import Availability, VerificationStatus
from apps.profiles.services import get_profile
from apps.staffing.services import create_job, create_shift

ZONES = ["Baneshwor", "Lalitpur", "Thamel", "Boudha", "Kirtipur"]
SERVICES = [
    ("Tutoring", "Home tutoring (school level)", 40_000, 60, True),
    ("Home help", "House cleaning", 30_000, 120, True),
    ("Home help", "Moving and packing help", 35_000, 120, True),
    ("Tech help", "Phone and computer setup", 45_000, 60, True),
    ("Tech help", "Data entry (remote)", 25_000, 60, False),
    ("Events", "Event helper", 30_000, 180, False),
]
STAFF_PHONE = "9800000001"
PEOPLE = {
    "customer": ("9800000002", "Asha Shrestha"),
    "student": ("9800000003", "Bibek Rai"),
    "business": ("9800000004", "Nima Lama"),
}


class Command(BaseCommand):
    help = "Create demo catalog, users, one booking and one shift."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_demo only runs with DEBUG=true.")
        if User.objects.filter(phone="+977" + STAFF_PHONE).exists():
            self.stdout.write("Demo data already exists.")
            return
        PlatformConfig.load()
        zones = [Zone.objects.get_or_create(name=name)[0] for name in ZONES]
        services = [self._service(*row) for row in SERVICES]
        password = secrets.token_urlsafe(12)
        User.objects.create_superuser(STAFF_PHONE, password, full_name="Operations")
        users = {
            role: User.objects.create_user(phone, role=role, full_name=name)
            for role, (phone, name) in PEOPLE.items()
        }
        self._profiles(users, zones, services)
        self._work(users, zones, services)
        self.stdout.write(f"Staff login:  {STAFF_PHONE}  password: {password}")
        for role, (phone, _) in PEOPLE.items():
            self.stdout.write(f"{role} OTP:  {phone}")

    def _service(self, category, name, rate, minimum, home_visit):
        parent, _ = Category.objects.get_or_create(name=category)
        return Service.objects.create(
            category=parent,
            name=name,
            hourly_rate_paisa=rate,
            min_duration_minutes=minimum,
            is_home_visit=home_visit,
        )

    def _profiles(self, users, zones, services):
        student = get_profile(users["student"])
        student.date_of_birth, student.college = date(2004, 5, 1), "Tribhuvan University"
        student.verification_status = VerificationStatus.APPROVED
        student.save()
        student.zones.set(zones[:3])
        student.skills.set({service.category for service in services})
        for weekday in range(7):
            Availability.objects.create(
                student=users["student"],
                weekday=weekday,
                start_time=time(7),
                end_time=time(20),
            )
        business = get_profile(users["business"])
        business.business_name, business.registration_number = "Himal Events", "DEMO-001"
        business.verification_status = VerificationStatus.APPROVED
        business.save()

    def _work(self, users, zones, services):
        tomorrow = timezone.localtime() + timedelta(days=1)
        start = tomorrow.replace(hour=10, minute=0, second=0, microsecond=0)
        create_booking(
            users["customer"],
            service=services[0],
            zone=zones[0],
            starts_at=start,
            duration_minutes=120,
            address="Shantinagar, Baneshwor",
            notes="Grade 8 maths",
        )
        job = create_job(
            users["business"],
            title="Conference registration desk",
            description="Greet guests, check names and hand out badges.",
            category=Category.objects.get(name="Events"),
            zone=zones[2],
            address="Thamel, Kathmandu",
            hourly_pay_paisa=20_000,
        )
        shift_start = start + timedelta(days=2)
        create_shift(
            users["business"],
            job.pk,
            starts_at=shift_start,
            ends_at=shift_start + timedelta(hours=6),
            headcount=3,
        )
