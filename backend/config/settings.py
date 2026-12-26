from datetime import timedelta
from pathlib import Path

import environ
from django.core.exceptions import ImproperlyConfigured
from django.utils.csp import CSP

BASE_DIR = Path(__file__).resolve().parent.parent
env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")

DEBUG = env.bool("DEBUG", default=False)
SECRET_KEY = env("SECRET_KEY")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])
REDIS_URL = env("REDIS_URL", default="")
OTP_DEBUG_ECHO = env.bool("OTP_DEBUG_ECHO", default=False)
ENABLE_DJANGO_ADMIN = env.bool("ENABLE_DJANGO_ADMIN", default=DEBUG)
EXPOSE_API_DOCS = env.bool("EXPOSE_API_DOCS", default=DEBUG)
SMS_BACKEND = env("SMS_BACKEND", default="apps.notifications.sms.ConsoleSmsBackend")

MIN_SECRET_LENGTH = 50
if not DEBUG:
    if len(SECRET_KEY) < MIN_SECRET_LENGTH or SECRET_KEY.startswith("change-me"):
        raise ImproperlyConfigured("SECRET_KEY must be a random value of 50+ characters")
    if OTP_DEBUG_ECHO:
        raise ImproperlyConfigured("OTP_DEBUG_ECHO must be off when DEBUG=false")
    if not REDIS_URL:
        raise ImproperlyConfigured("REDIS_URL is required when DEBUG=false")
    if SMS_BACKEND.endswith("ConsoleSmsBackend"):
        raise ImproperlyConfigured("The console SMS backend logs OTPs; configure a real one")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    "drf_spectacular_sidecar",
    "apps.common",
    "apps.accounts",
    "apps.catalog",
    "apps.profiles",
    "apps.verification",
    "apps.bookings",
    "apps.staffing",
    "apps.payments",
    "apps.reviews",
    "apps.notifications",
]

MIDDLEWARE = [
    "apps.common.middleware.HealthMiddleware",
    "apps.common.observability.RequestLogMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "apps.common.middleware.ApiSafetyMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

DATABASES = {"default": env.db("DATABASE_URL")}
DATABASES["default"]["CONN_MAX_AGE"] = 60
DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
# A stuck query or lock fails quickly instead of holding a worker.
# Options given in DATABASE_URL, such as sslmode, are kept and win.
_url_options = DATABASES["default"].get("OPTIONS", {})
DATABASES["default"]["OPTIONS"] = {
    "connect_timeout": 5,
    **_url_options,
    "options": (
        "-c statement_timeout=15000 -c lock_timeout=5000 "
        "-c idle_in_transaction_session_timeout=30000 " + _url_options.get("options", "")
    ).strip(),
}

AUTH_USER_MODEL = "accounts.User"
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
_VALIDATORS = "django.contrib.auth.password_validation"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"{_VALIDATORS}.UserAttributeSimilarityValidator"},
    {"NAME": f"{_VALIDATORS}.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": f"{_VALIDATORS}.CommonPasswordValidator"},
    {"NAME": f"{_VALIDATORS}.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kathmandu"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# KYC files live here. There is deliberately no MEDIA_URL: files are only ever
# served by verification.views.KycFileView after a signed-link check.
MEDIA_ROOT = BASE_DIR / "private_media"
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024

if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": REDIS_URL,
            "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2},
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.db.DatabaseCache",
            "LOCATION": "django_cache",
        }
    }

CELERY_BROKER_URL = REDIS_URL or "memory://"
CELERY_TASK_ALWAYS_EAGER = not REDIS_URL
CELERY_TIMEZONE = TIME_ZONE
CELERY_BEAT_SCHEDULE = {
    "booking-reminders": {
        "task": "apps.notifications.tasks.send_booking_reminders",
        "schedule": timedelta(minutes=15),
    },
    "close-overdue-shifts": {
        "task": "apps.staffing.tasks.close_overdue_shifts",
        "schedule": timedelta(hours=1),
    },
    "purge-old-codes": {
        "task": "apps.accounts.tasks.purge_old_codes",
        "schedule": timedelta(hours=6),
    },
}
CELERY_TASK_TIME_LIMIT = 120
CELERY_TASK_SOFT_TIME_LIMIT = 90

# --- Browser security -------------------------------------------------------
CLIENT_ORIGINS = {
    "web": env.list("WEB_ORIGINS", default=[]),
    "admin": env.list("ADMIN_ORIGINS", default=[]),
}
CORS_ALLOWED_ORIGINS = CLIENT_ORIGINS["web"] + CLIENT_ORIGINS["admin"]
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    "accept",
    "authorization",
    "content-type",
    "idempotency-key",
    "x-client",
]
CORS_EXPOSE_HEADERS = ["x-request-id"]
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])
SECURE_CSP = {
    "default-src": [CSP.NONE],
    "script-src": [CSP.SELF],
    "style-src": [CSP.SELF, CSP.UNSAFE_INLINE],
    "img-src": [CSP.SELF, "data:"],
    "font-src": [CSP.SELF],
    "connect-src": [CSP.SELF],
    "form-action": [CSP.SELF],
    "base-uri": [CSP.NONE],
    "frame-ancestors": [CSP.NONE],
}
X_FRAME_OPTIONS = "DENY"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = REFRESH_COOKIE_SECURE = not DEBUG
if not DEBUG:
    SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=True)
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    if env.bool("TRUST_X_FORWARDED_PROTO", default=False):
        SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# --- API --------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["apps.common.parsers.JSONObjectParser"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PAGINATION_CLASS": "apps.common.pagination.DefaultPagination",
    "EXCEPTION_HANDLER": "apps.common.exceptions.api_exception_handler",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/min",
        "user": "240/min",
        "otp_request": "30/hour",
        "otp_verify": "60/hour",
        "staff_login": "20/min",
        "kyc_upload": "20/hour",
    },
    # Without this DRF trusts any client-supplied X-Forwarded-For header, which
    # would let an attacker dodge every IP throttle.
    # A wrong value behind a proxy would put every user in one bucket, so
    # production must state it.
    "NUM_PROXIES": env.int("NUM_PROXIES", default=0) if DEBUG else env.int("NUM_PROXIES"),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "KaamSathi API",
    "DESCRIPTION": (
        "Student gig marketplace for Nepal. All money is in integer paisa "
        "(100 paisa = NPR 1). Prices, payouts and permissions are decided by the server."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
    "REDOC_DIST": "SIDECAR",
    "SWAGGER_UI_SETTINGS": {"persistAuthorization": False},
    "COMPONENT_SPLIT_REQUEST": True,
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "POSTPROCESSING_HOOKS": [
        "drf_spectacular.hooks.postprocess_schema_enums",
        "apps.common.schema.add_error_responses",
    ],
    "ENUM_NAME_OVERRIDES": {
        "RoleEnum": "apps.accounts.models.User.Role",
        "SelfServiceRoleEnum": "apps.accounts.serializers.SELF_SERVICE_ROLES",
        "BookingStatusEnum": "apps.bookings.models.Booking.Status",
        "JobStatusEnum": "apps.staffing.models.Job.Status",
        "ShiftStatusEnum": "apps.staffing.models.Shift.Status",
        "ApplicationStatusEnum": "apps.staffing.models.Application.Status",
        "PayoutStatusEnum": "apps.payments.models.Payout.Status",
        "PaymentKindEnum": "apps.payments.models.Payment.Kind",
        "PaymentMethodEnum": "apps.payments.models.Payment.Method",
        "DisputeStatusEnum": "apps.reviews.models.Dispute.Status",
        "VerificationStatusEnum": "apps.profiles.models.VerificationStatus",
    },
}

# --- Business rules ---------------------------------------------------------
OTP_TTL_SECONDS = 300
OTP_MAX_ATTEMPTS = 5
OTP_MAX_PER_HOUR = 5
OTP_MAX_PER_DAY = 10
OTP_GLOBAL_MAX_PER_HOUR = env.int("OTP_GLOBAL_MAX_PER_HOUR", default=500)
SESSION_MAX_DAYS = 90
OTP_RESEND_SECONDS = 30
KYC_LINK_TTL_SECONDS = 120
KYC_MAX_FILE_BYTES = 5 * 1024 * 1024
KYC_MAX_DOCUMENTS = 10
HOME_VISIT_MINIMUM_AGE = 18
CHECK_IN_EARLY_MINUTES = 60
CHECK_OUT_EARLY_MINUTES = 15
NO_SHOW_GRACE_MINUTES = 30
SHIFT_AUTO_CLOSE_HOURS = 48

# --- App releases -----------------------------------------------------------
APP_VERSIONS = {
    platform: {
        "minimum_version": env(f"{platform.upper()}_MINIMUM_VERSION", default="1.0.0"),
        "latest_version": env(f"{platform.upper()}_LATEST_VERSION", default="1.0.0"),
        "store_url": env(f"{platform.upper()}_STORE_URL", default=""),
    }
    for platform in ("android", "ios")
}
PRIVACY_POLICY_URL = env("PRIVACY_POLICY_URL", default="")

# --- Logs and alerts --------------------------------------------------------
ADMINS = env.list("ERROR_ALERT_EMAILS", default=[])
SERVER_EMAIL = env("SERVER_EMAIL", default="errors@localhost")
EMAIL_TIMEOUT = 10
if ADMINS:
    vars().update(env.email_url("EMAIL_URL"))

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"},
        "json": {"()": "apps.common.observability.JsonFormatter"},
    },
    "filters": {"redact": {"()": "apps.common.observability.RedactSignedLinks"}},
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "filters": ["redact"],
            "formatter": "plain" if DEBUG else "json",
        },
        "alert": {
            "class": "apps.common.observability.AlertHandler",
            "filters": ["redact"],
            "level": "ERROR",
        },
    },
    "root": {"handlers": ["console", "alert"] if ADMINS else ["console"], "level": "INFO"},
    # Replace Django's own mail handler, which would attach request data.
    "loggers": {"django": {"handlers": [], "level": "INFO", "propagate": True}},
}
