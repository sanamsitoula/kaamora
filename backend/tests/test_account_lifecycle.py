import json
import logging

import pytest
from django.core.management import call_command

from apps.accounts.models import User
from apps.bookings.models import Booking
from apps.common.observability import AlertHandler, JsonFormatter
from apps.verification.models import KycDocument

from .test_kyc import image, upload

pytestmark = pytest.mark.django_db
YES = {"confirm": True}


def test_delete_removes_personal_data(
    make_user, settings, tmp_path, django_capture_on_commit_callbacks
):
    student = make_user("student")
    upload(student, image())
    stored = tmp_path / KycDocument.objects.get().file.name
    assert stored.exists()
    phone = student.user.phone
    student.call("post", "/me/delete/", {"confirm": False}, 400)
    with django_capture_on_commit_callbacks(execute=True):
        student.call("post", "/me/delete/", YES, 204)
    user = User.objects.get(pk=student.user.pk)
    assert (user.full_name, user.is_active) == ("Deleted user", False)
    assert not hasattr(user, "student_profile") and not stored.exists()
    assert not User.objects.filter(phone=phone).exists()


def test_delete_waits_for_open_work_and_money(completed, customer, student, ops):
    for client in (customer, student):
        client.call("post", "/me/delete/", YES, 409)
    money = {"booking": completed["id"], "method": "cash", "amount_paisa": 60_000}
    ops.call("post", "/ops/payments/", {**money, "reference": "C1"}, 201)
    customer.call("post", "/me/delete/", YES, 204)
    assert Booking.objects.get().address == ""
    payout = student.call("get", "/payouts/")["results"][0]["id"]
    body = {"method": "bank", "reference": "P1"}
    ops.call("post", f"/ops/payouts/{payout}/pay/", body, 200)
    student.call("post", "/me/delete/", YES, 204)


def test_delete_refused_with_open_booking_or_for_staff(booking, customer, ops):
    customer.call("post", "/me/delete/", YES, 409)
    ops.call("post", "/me/delete/", YES, 409)


def test_app_version(anon, settings):
    settings.PRIVACY_POLICY_URL = "https://example.test/privacy"
    body = anon.call("get", "/app-version/?platform=android", expect=200)
    assert body["minimum_version"] == "1.0.0"
    assert body["privacy_policy_url"] == "https://example.test/privacy"
    anon.call("get", "/app-version/?platform=symbian", expect=400)


@pytest.mark.parametrize("path", ["refresh", "logout", "staff/login", "otp/request"])
@pytest.mark.parametrize("body", ["[]", '"x"', "3", "null", "{"])
def test_odd_bodies_are_client_errors(anon, path, body):
    response = anon.post(f"/api/v1/auth/{path}/", body, content_type="application/json")
    assert response.status_code == 400


def test_odd_urls_are_client_errors(ops, business):
    for path in ("/ops/users/?search=%00", "/ops/bookings/?status=%00", "/ops/kyc/?status=%00"):
        assert ops.get(f"/api/v1{path}").status_code == 400
    huge = "9" * 30
    for path in ("jobs/abc/close", "shifts/abc/cancel", f"shifts/{huge}/close"):
        assert business.post(f"/api/v1/business/{path}/").status_code == 404


def test_responses_are_not_cached_and_carry_a_request_id(customer):
    response = customer.get("/api/v1/me/")
    assert "no-store" in response["Cache-Control"] and len(response["X-Request-ID"]) == 32


def test_request_log_hides_signed_links(anon, caplog):
    with caplog.at_level(logging.INFO, "kaamsathi.access"):
        anon.get("/api/v1/kyc/files/secret-token/")
    line = json.loads(JsonFormatter().format(caplog.records[0]))
    assert line["status"] == 404 and "secret-token" not in json.dumps(line)


def test_alert_has_no_personal_data_and_is_not_repeated(mailoutbox, settings):
    settings.ADMINS = ["oncall@example.test"]
    secret = "+977" + "9841234567"
    logger = logging.Logger("test")
    logger.addHandler(AlertHandler())
    for _ in range(3):
        try:
            raise ValueError(f"phone {secret}")
        except ValueError:
            logger.exception("Request failed")
    assert len(mailoutbox) == 1
    text = mailoutbox[0].subject + mailoutbox[0].body
    assert "ValueError" in text and secret not in text


def test_seed_demo(settings, capsys):
    settings.DEBUG = True
    call_command("seed_demo")
    call_command("seed_demo")
    assert User.objects.count() == 4 and Booking.objects.count() == 1
