import re
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.accounts.models import OtpChallenge, User

PHONE = "9841234567"
FULL = "+977" + PHONE
pytestmark = pytest.mark.django_db


@pytest.fixture
def get_code(anon, monkeypatch, django_capture_on_commit_callbacks):
    sent = []
    monkeypatch.setattr(
        "apps.notifications.sms.ConsoleSmsBackend.send", lambda self, phone, text: sent.append(text)
    )

    def fetch(phone=PHONE):
        with django_capture_on_commit_callbacks(execute=True):
            body = anon.call("post", "/auth/otp/request/", {"phone": phone}, 202)
        assert "debug_code" not in body
        return re.match(r"\d{6}", sent[-1])[0]

    return fetch


def verify(client, code, expect, **extra):
    data = {"phone": PHONE, "code": code, **extra}
    headers = {"headers": extra.pop("headers")} if "headers" in extra else {}
    data.pop("headers", None)
    return client.call("post", "/auth/otp/verify/", data, expect, **headers)


def wrong(code):
    return f"{(int(code) + 1) % 10**6:06d}"


def test_sign_up_then_sign_in(anon, get_code):
    session = verify(anon, get_code(), 200, role="student", full_name="Bibek")
    assert session["is_new_user"] and session["user"]["role"] == "student"
    OtpChallenge.objects.update(created_at=timezone.now() - timedelta(minutes=5))
    assert verify(anon, get_code(), 200)["is_new_user"] is False


def test_missing_role_keeps_code_usable(anon, get_code):
    code = get_code()
    assert "role" in verify(anon, code, 400)["error"]["fields"]
    verify(anon, code, 200, role="customer")


def test_cannot_register_as_admin(anon, get_code):
    verify(anon, get_code(), 400, role="admin")


def test_code_is_stored_hashed_and_single_use(anon, get_code):
    code = get_code()
    assert code not in OtpChallenge.objects.get().code_hash
    verify(anon, code, 200, role="customer")
    verify(anon, code, 401)


def test_code_expires(anon, get_code):
    code = get_code()
    OtpChallenge.objects.update(expires_at=timezone.now())
    verify(anon, code, 401, role="customer")


@pytest.mark.parametrize("extra", [{"role": "customer"}, {}])
def test_five_wrong_guesses_burn_the_code(anon, get_code, extra):
    code = get_code()
    for _ in range(5):
        verify(anon, wrong(code), 401, **extra)
    verify(anon, code, 401, role="customer")


def test_resend_and_hourly_limits(anon, get_code):
    get_code()
    anon.call("post", "/auth/otp/request/", {"phone": PHONE}, 429)
    for _ in range(4):
        OtpChallenge.objects.update(created_at=timezone.now() - timedelta(minutes=2))
        get_code()
    OtpChallenge.objects.update(created_at=timezone.now() - timedelta(minutes=2))
    anon.call("post", "/auth/otp/request/", {"phone": PHONE}, 429)


def test_ip_throttle_ignores_forwarded_header(anon):
    codes = [
        anon.post(
            "/api/v1/auth/otp/request/",
            {"phone": f"98000001{n:02d}"},
            format="json",
            headers={"X-Forwarded-For": f"10.0.0.{n}"},
        ).status_code
        for n in range(31)
    ]
    assert codes == [202] * 30 + [429]


@pytest.mark.parametrize("change", [{"is_active": False}, {"is_staff": True, "role": "admin"}])
def test_otp_refused_for_suspended_and_staff(anon, get_code, change):
    User.objects.create_user(PHONE, **change)
    verify(anon, get_code(), 401)


def test_staff_login(anon, ops, customer):
    path = "/auth/staff/login/"
    good = {"phone": ops.user.phone, "password": "a-long-test-password"}
    assert anon.call("post", path, good, 200)["user"]["is_staff"]
    anon.call("post", path, {**good, "password": "nope"}, 401)
    customer.user.set_password("a-long-test-password")
    customer.user.save()
    anon.call("post", path, {**good, "phone": customer.user.phone}, 401)


def test_staff_lockout_is_per_phone_and_ip(anon, ops):
    data = {"phone": ops.user.phone, "password": "nope"}

    def attempt(ip, password="nope"):  # noqa: S107
        body = {**data, "password": password}
        path = "/api/v1/auth/staff/login/"
        return anon.post(path, body, format="json", REMOTE_ADDR=ip).status_code

    assert [attempt("10.1.1.1") for _ in range(6)] == [401] * 5 + [429]
    assert attempt("10.1.1.1", "a-long-test-password") == 429
    # A stranger's failures do not lock staff out elsewhere.
    assert attempt("10.1.1.2", "a-long-test-password") == 200


def test_django_admin_login_locks(client, ops):
    body = {"username": ops.user.phone, "password": "nope"}
    for _ in range(5):
        client.post("/django-admin/login/", body)
    body["password"] = "a-long-test-password"
    page = client.post("/django-admin/login/", body)
    assert page.status_code == 200 and b"Too many attempts" in page.content


def test_requesting_codes_cannot_lock_the_owner_out(anon, get_code):
    mine = get_code()
    OtpChallenge.objects.update(created_at=timezone.now() - timedelta(minutes=1))
    get_code()
    verify(anon, mine, 200, role="customer")


def test_daily_and_global_sms_limits(anon, get_code, settings):
    settings.OTP_GLOBAL_MAX_PER_HOUR = 1
    get_code()
    anon.call("post", "/auth/otp/request/", {"phone": "9811111111"}, 429)
    settings.OTP_GLOBAL_MAX_PER_HOUR = 100
    settings.OTP_MAX_PER_DAY = 1
    OtpChallenge.objects.update(created_at=timezone.now() - timedelta(hours=3))
    anon.call("post", "/auth/otp/request/", {"phone": PHONE}, 429)


def test_reused_refresh_token_revokes_that_session_only(anon, get_code):
    stolen = verify(anon, get_code(), 200, role="customer")["refresh"]
    OtpChallenge.objects.update(created_at=timezone.now() - timedelta(minutes=5))
    other_device = verify(anon, get_code(), 200)["refresh"]
    live = anon.call("post", "/auth/refresh/", {"refresh": stolen}, 200)["refresh"]
    anon.call("post", "/auth/refresh/", {"refresh": stolen}, 401)
    anon.call("post", "/auth/refresh/", {"refresh": live}, 401)
    anon.call("post", "/auth/refresh/", {"refresh": other_device}, 200)


def test_session_has_an_absolute_end(anon, get_code, settings):
    token = verify(anon, get_code(), 200, role="customer")["refresh"]
    settings.SESSION_MAX_DAYS = 0
    anon.call("post", "/auth/refresh/", {"refresh": token}, 401)


def test_access_token_is_not_a_refresh_token(anon, get_code):
    token = verify(anon, get_code(), 200, role="customer")["access"]
    anon.call("post", "/auth/refresh/", {"refresh": token}, 401)


def test_mobile_refresh_rotates_and_logout_revokes(anon, get_code):
    first = verify(anon, get_code(), 200, role="customer")["refresh"]
    second = anon.call("post", "/auth/refresh/", {"refresh": first}, 200)["refresh"]
    anon.call("post", "/auth/refresh/", {"refresh": first}, 401)
    anon.call("post", "/auth/logout/", {"refresh": second}, 204)
    anon.call("post", "/auth/refresh/", {"refresh": second}, 401)


def test_browser_refresh_uses_httponly_cookie(anon, get_code):
    web = {"X-Client": "web", "Origin": "http://web.test"}
    session = verify(anon, get_code(), 200, role="customer", headers=web)
    assert "refresh" not in session
    cookie = anon.cookies["ks_refresh_web"]
    assert cookie["httponly"] and cookie["samesite"] == "Strict"
    # Without the custom header the cookie is ignored, which is the CSRF defence.
    anon.call("post", "/auth/refresh/", {}, 401)
    for bad in ({"Origin": "https://evil.test"}, {"Origin": "http://admin.test"}):
        anon.call("post", "/auth/refresh/", {}, 403, headers={**web, **bad})
    anon.call("post", "/auth/refresh/", {}, 403, headers={"X-Client": "web"})
    assert "refresh" not in anon.call("post", "/auth/refresh/", {}, 200, headers=web)
    anon.call("post", "/auth/logout/", {}, 204, headers=web)
    anon.call("post", "/auth/refresh/", {}, 401, headers=web)


def test_web_origin_cannot_use_the_admin_cookie(anon, ops):
    body = {"phone": ops.user.phone, "password": "a-long-test-password"}
    admin = {"X-Client": "admin", "Origin": "http://admin.test"}
    anon.call("post", "/auth/staff/login/", body, 200, headers=admin)
    anon.call("post", "/auth/refresh/", {}, 403, headers={**admin, "Origin": "http://web.test"})
    anon.call("post", "/auth/refresh/", {}, 200, headers=admin)


def test_verified_name_is_locked(student, customer):
    student.call("patch", "/me/", {"full_name": "Somebody Else"}, 400)
    student.call("patch", "/me/", {"full_name": student.user.full_name}, 200)


def test_suspension_ends_sessions(anon, ops, get_code):
    session = verify(anon, get_code(), 200, role="customer")
    body = {"is_active": False, "reason": "Fraud"}
    ops.call("post", f"/ops/users/{session['user']['id']}/active/", body, 200)
    anon.call("post", "/auth/refresh/", {"refresh": session["refresh"]}, 401)
    anon.credentials(HTTP_AUTHORIZATION=f"Bearer {session['access']}")
    anon.call("get", "/me/", expect=401)


def test_me_cannot_escalate(customer):
    body = customer.call(
        "patch", "/me/", {"full_name": "New", "role": "admin", "is_staff": True}, 200
    )
    assert (body["full_name"], body["role"], body["is_staff"]) == ("New", "customer", False)


@pytest.mark.parametrize("phone", ["12345", "9741", "98412345678", "٩٨٤١٢٣٤٥٦٧"])
def test_bad_phone_rejected(anon, phone):
    anon.call("post", "/auth/otp/request/", {"phone": phone}, 400)
