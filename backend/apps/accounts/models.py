from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.validators import RegexValidator
from django.db import models

phone_validator = RegexValidator(r"^\+9779[678]\d{8}$", "Enter a valid Nepali mobile number.")


def normalize_phone(value):
    """Return +977XXXXXXXXXX for the common ways people type a Nepali mobile."""
    digits = "".join(ch for ch in str(value) if ch.isascii() and ch.isdigit())
    if digits.startswith("00977"):
        digits = digits[5:]
    elif digits.startswith("977") and len(digits) == 13:
        digits = digits[3:]
    return f"+977{digits}"


class UserManager(BaseUserManager):
    def get_by_natural_key(self, phone):
        return self.get(phone=normalize_phone(phone))

    def create_user(self, phone, password=None, **extra):
        if not phone:
            raise ValueError("Phone is required")
        user = self.model(phone=normalize_phone(phone), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, phone, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True, role=User.Role.ADMIN)
        return self.create_user(phone, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        CUSTOMER = "customer"
        STUDENT = "student"
        BUSINESS = "business"
        ADMIN = "admin"

    phone = models.CharField(max_length=15, unique=True, validators=[phone_validator])
    full_name = models.CharField(max_length=120, blank=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.CUSTOMER)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()
    USERNAME_FIELD = "phone"

    class Meta:
        ordering = ["-id"]
        constraints = [
            # Staff powers and marketplace roles never mix on one account.
            models.CheckConstraint(
                condition=models.Q(is_staff=True, role="admin")
                | (models.Q(is_staff=False) & ~models.Q(role="admin")),
                name="staff_iff_admin_role",
            )
        ]

    def __str__(self):
        return f"{self.full_name or 'User'} ({self.role})"


class OtpChallenge(models.Model):
    phone = models.CharField(max_length=15)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["phone", "-created_at"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        return f"OTP {self.pk}"
