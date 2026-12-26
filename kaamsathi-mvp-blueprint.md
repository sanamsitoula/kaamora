# KaamSathi: MVP Project Structure and Setup

> The original plan, kept for reference. The mobile apps were built natively instead (Kotlin and Swift),
> and `README.md` describes the current project.

Stack: **Django + Django REST Framework** (Python) API, **React + TypeScript** for web and admin, **React Native (Expo)** for mobile.

This replaces the Next.js + Supabase stack in the business plan. KaamSathi is still a working name.

## 1. Architecture

```
 Web (React)        Admin (React)       Mobile (Expo)
 customer/student/  operations team     customer/student
 business portals
        \                 |                  /
                REST API  /api/v1  (Django + DRF, JWT)
                  |            |              |
             PostgreSQL   Redis + Celery   Private file storage
                          (SMS, reminders)  (KYC documents)
```

One backend holds all business rules. The three clients never calculate prices, payouts or permissions themselves.

**Build order:** API, then web, then admin, then mobile. The business plan advises against native apps for the MVP, so start `mobile/` only after the web pilot has completed paid bookings.

## 2. Repository structure

```
kaamsathi/
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── config/                 # settings, urls, celery, wsgi
│   ├── apps/
│   │   ├── accounts/           # user, roles, phone OTP
│   │   ├── profiles/           # student, customer, business
│   │   ├── verification/       # KYC upload and review
│   │   ├── catalog/            # categories, services, zones
│   │   ├── bookings/           # household/B2C bookings
│   │   ├── staffing/           # jobs, applications, shifts, attendance
│   │   ├── payments/           # payments, payouts, commission
│   │   ├── reviews/            # ratings and disputes
│   │   └── notifications/      # SMS, email, push
│   └── tests/
├── web/
│   └── src/
│       ├── api/                # HTTP client, generated types
│       ├── auth/               # session, route guards
│       ├── components/
│       ├── features/           # customer/ student/ business/
│       ├── routes/
│       └── main.tsx
├── admin/
│   └── src/
│       ├── api/
│       ├── auth/
│       ├── features/           # verification/ bookings/ matching/
│       │                       # payments/ disputes/ reports/
│       └── main.tsx
├── mobile/
│   └── src/
│       ├── app/                # Expo Router screens
│       ├── api/
│       ├── components/
│       └── features/           # customer/ student/
├── docker-compose.yml
└── README.md
```

In each Django app, add `serializers.py`, `permissions.py`, `services.py` (business rules) and `urls.py` as you build it.

## 3. Prerequisites

- Python 3.12 or newer
- Node.js 22 LTS or newer
- Docker Desktop (for PostgreSQL and Redis)
- Git
- For mobile: an Android emulator, or a phone with a compatible Expo Go or development build

Commands below are for macOS/Linux. On Windows use WSL, or activate with `.venv\Scripts\activate`.

## 4. Local services

`docker-compose.yml` (development only):

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_DB: kaamsathi
      POSTGRES_USER: kaamsathi
      POSTGRES_PASSWORD: localdev
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
  redis:
    image: redis:7
    ports: ["6379:6379"]
volumes:
  pgdata:
```

## 5. Backend setup

### 5.1 Create the project

```bash
mkdir -p kaamsathi/backend && cd kaamsathi      # save docker-compose.yml here
docker compose up -d
cd backend
python3 -m venv .venv && source .venv/bin/activate
```

`backend/requirements.txt`:

```text
Django>=6.1,<6.2
djangorestframework>=3.18,<4
djangorestframework-simplejwt>=5.5,<6
django-cors-headers>=4.9,<5
django-environ>=0.14,<1
drf-spectacular>=0.30,<1
psycopg[binary]>=3.3,<4
celery[redis]>=5.7,<6
Pillow
```

```bash
pip install -r requirements.txt
django-admin startproject config .
mkdir apps && touch apps/__init__.py
for app in accounts profiles verification catalog bookings staffing payments reviews notifications; do
  mkdir apps/$app
  python manage.py startapp $app apps/$app
  sed -i.bak "s/name = .*/name = \"apps.$app\"/" apps/$app/apps.py && rm apps/$app/apps.py.bak
done
```

**Do not run `migrate` until the custom user model (5.4) is in place.** Changing it later is painful.

### 5.2 Environment

`backend/.env.example` (copy to `.env`, never commit `.env`):

```ini
DEBUG=true
SECRET_KEY=change-me-to-a-long-random-value-of-at-least-50-characters
ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=postgres://kaamsathi:localdev@localhost:5432/kaamsathi
REDIS_URL=redis://localhost:6379/0
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174
```

### 5.3 Settings

Append to `backend/config/settings.py`:

```python
import environ

env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")

DEBUG = env.bool("DEBUG", default=False)
SECRET_KEY = env("SECRET_KEY")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])
DATABASES = {"default": env.db("DATABASE_URL")}
TIME_ZONE = "Asia/Kathmandu"
AUTH_USER_MODEL = "accounts.User"

INSTALLED_APPS += [
    "corsheaders", "rest_framework", "drf_spectacular",
    "apps.accounts", "apps.profiles", "apps.verification", "apps.catalog",
    "apps.bookings", "apps.staffing", "apps.payments", "apps.reviews",
    "apps.notifications",
]
MIDDLEWARE.insert(0, "corsheaders.middleware.CorsMiddleware")
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}
CELERY_BROKER_URL = env("REDIS_URL")
```

### 5.4 Core models

`backend/apps/accounts/models.py`:

```python
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, phone, password=None, **extra):
        if not phone:
            raise ValueError("Phone is required")
        user = self.model(phone=phone, **extra)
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

    phone = models.CharField(max_length=15, unique=True)
    full_name = models.CharField(max_length=120, blank=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.CUSTOMER)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()
    USERNAME_FIELD = "phone"
```

`backend/apps/bookings/models.py`:

```python
from django.conf import settings
from django.db import models


class Booking(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "requested"
        ASSIGNED = "assigned"
        ACCEPTED = "accepted"
        IN_PROGRESS = "in_progress"
        COMPLETED = "completed"
        CANCELLED = "cancelled"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
                                 related_name="bookings")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
                                related_name="gigs", null=True, blank=True)
    service_name = models.CharField(max_length=100)
    address = models.CharField(max_length=255)
    starts_at = models.DateTimeField()
    duration_minutes = models.PositiveIntegerField()
    price_paisa = models.PositiveIntegerField()       # set by the server
    commission_paisa = models.PositiveIntegerField()  # set by the server
    status = models.CharField(max_length=12, choices=Status.choices,
                              default=Status.REQUESTED)
    created_at = models.DateTimeField(auto_now_add=True)
```

Replace `service_name` with a foreign key once `catalog.Service` exists.

### 5.5 API routes

`backend/config/urls.py`:

```python
from django.contrib import admin
from django.urls import path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/v1/auth/token/", TokenObtainPairView.as_view()),
    path("api/v1/auth/refresh/", TokenRefreshView.as_view()),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
]
```

### 5.6 Run

```bash
cp .env.example .env
python manage.py makemigrations accounts bookings
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

API docs: http://localhost:8000/api/docs/

Add Celery (`config/celery.py`) when you build the first SMS or reminder task.

## 6. Web app setup

From `kaamsathi/`:

```bash
npm create vite@latest web -- --template react-ts
cd web
npm install
npm install react-router @tanstack/react-query axios react-hook-form zod
npm install tailwindcss @tailwindcss/vite
npm run dev
```

If the scaffolder offers to install and start the app, you can decline and run the commands above.

Add `tailwindcss()` to `plugins` in `vite.config.ts` (import from `@tailwindcss/vite`), and put `@import "tailwindcss";` at the top of `src/index.css`.

`web/.env`:

```ini
VITE_API_URL=http://localhost:8000/api/v1
```

`web/src/api/client.ts`:

```ts
import axios from "axios";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => { accessToken = token; };

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});
```

This keeps the token in memory, so a page reload logs the user out. Before the pilot, add a refresh token in an HttpOnly cookie with CSRF protection.

## 7. Admin app setup

```bash
npm create vite@latest admin -- --template react-ts
cd admin
npm install
npm install react-router @tanstack/react-query @tanstack/react-table axios
npm run dev -- --port 5174
```

Use the same `.env` and API client pattern. Every admin endpoint must check staff permission **on the server**. Hiding a screen in React is not security. Django's built-in `/django-admin/` can cover gaps early on.

## 8. Mobile app setup (after the web pilot)

```bash
npx create-expo-app@latest mobile
cd mobile
npx expo install expo-secure-store expo-location expo-image-picker expo-notifications
npm install @tanstack/react-query axios
npx expo start
```

`mobile/.env` (use your computer's LAN IP, since `localhost` means the phone itself):

```ini
EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api/v1
```

For device testing, add that IP to the backend's `ALLOWED_HOSTS` and run `python manage.py runserver 0.0.0.0:8000` on a trusted network. Store tokens with `expo-secure-store`. Push notifications need a development build.

## 9. MVP scope

| Area | Web | Admin | Mobile (later) |
|---|---|---|---|
| Sign-in | Phone OTP | Staff login | Phone OTP |
| Customer | Request, track, rate | Assign student | Request, track, rate |
| Student | Profile, KYC, availability, accept gigs | Approve KYC | Accept gigs, check in/out |
| Business | KYC, post shifts, approve applicants | Verify, manage | Not planned |
| Payments | Show price and status | Record payments and payouts | Show status |

**Not in the MVP:** AI matching, live GPS tracking, automated payroll, wallet or escrow, rewards.

## 10. Build plan

These are planning estimates for one or two developers. Adjust to your team.

| Stage | Deliverable | Done when |
|---|---|---|
| 1 | Setup, accounts, OTP, roles | Each role can sign in and sees only its own data |
| 2 | Profiles and KYC review | Admin can approve or reject a student |
| 3 | Catalog and bookings | Request to completion works with manual matching |
| 4 | Jobs, applications, shifts, attendance | A business can fill and close a shift |
| 5 | Payments, payouts, reviews, disputes | Every rupee can be reconciled |
| 6 | Security testing and pilot | 30 to 50 paid transactions |

Start with manual payment recording. Add eSewa and Khalti once you have merchant accounts, following their current official docs. Confirm every payment server-to-server before marking it paid, and never trust the browser redirect alone.

## 11. Rules to enforce before launch

- [ ] Users can read only their own bookings and documents (test this).
- [ ] KYC files are private, served through short-lived authorised links.
- [ ] OTPs are hashed, expire, and are rate-limited.
- [ ] Only verified students aged 18+ can take home-visit work.
- [ ] Pay rates are checked against a configurable legal minimum, confirmed with a lawyer.
- [ ] Booking status changes follow allowed transitions and are logged.
- [ ] Production uses `DEBUG=false`, HTTPS, strong secrets and tested database backups.
- [ ] Legal review covers worker classification, e-commerce listing and data handling.
