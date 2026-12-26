import io
from datetime import date

import pytest
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.common.models import AuditLog
from apps.profiles.models import StudentProfile
from apps.verification.models import KycDocument

pytestmark = pytest.mark.django_db


def image(fmt="JPEG", trailer=b"", exif=False):
    out = io.BytesIO()
    options = {}
    if exif:
        tags = Image.Exif()
        tags[0x010E] = "secret-location"
        options["exif"] = tags
    Image.new("RGB", (20, 20), "red").save(out, fmt, **options)
    return out.getvalue() + trailer


def upload(client, data, doc_type="citizenship", expect=201, name="a.jpg"):
    body = {"doc_type": doc_type, "file": SimpleUploadedFile(name, data)}
    return client.call("post", "/kyc/documents/", body, expect, format="multipart")


@pytest.fixture
def new_student(make_user):
    return make_user("student")


@pytest.fixture
def submitted(new_student):
    upload(new_student, image())
    upload(new_student, image("PNG"), "student_id")
    new_student.call("post", "/kyc/submit/", expect=200)
    return new_student


def fetch(client, link):
    return client.get(link["url"])


def test_full_review(submitted, ops):
    row = ops.call("get", "/ops/kyc/", expect=200)[0]
    assert row["user_id"] == submitted.user.pk and len(row["documents"]) == 2
    ops.call("post", f"/ops/kyc/{submitted.user.pk}/approve/", expect=200)
    assert submitted.call("get", "/kyc/status/")["status"] == "approved"
    ops.call("post", f"/ops/kyc/{submitted.user.pk}/approve/", expect=409)
    ops.call("post", f"/ops/kyc/{submitted.user.pk}/reject/", {"note": "Expired ID"}, 200)
    assert submitted.call("get", "/profiles/student/")["verification_note"] == "Expired ID"
    submitted.call("post", "/kyc/submit/", expect=200)


def test_submit_lists_what_is_missing(new_student):
    body = new_student.call("post", "/kyc/submit/", expect=409)
    assert "citizenship" in body["error"]["message"]


def test_identity_locks_after_submission(submitted):
    submitted.call("patch", "/profiles/student/", {"date_of_birth": "1990-01-01"}, 400)
    submitted.call("patch", "/profiles/student/", {"bio": "Hello"}, 200)
    upload(submitted, image(), expect=409)
    pk = submitted.call("get", "/kyc/documents/")[0]["id"]
    submitted.call("delete", f"/kyc/documents/{pk}/", expect=409)


@pytest.mark.parametrize(
    "data",
    [
        b"<html><script>alert(1)</script>",
        b"",
        b"GIF89a....",
        b"MZ\x90\x00",
        b"\xff\xd8\xff",
        b"%PDF-1.7 <script>",
    ],
)
def test_bad_files_rejected(new_student, data):
    upload(new_student, data, expect=400)


def test_oversized_file_rejected(new_student, settings):
    settings.KYC_MAX_FILE_BYTES = 100
    upload(new_student, image(), expect=400)


def test_images_are_scrubbed(new_student):
    upload(new_student, image(trailer=b"<?php evil", exif=True), name="../../evil.php")
    document = KycDocument.objects.get()
    stored = document.file.read()
    assert b"evil" not in stored and b"secret-location" not in stored
    assert document.file.name.startswith(f"kyc/{new_student.user.pk}/")
    assert document.file.name.endswith(".jpg")


def test_other_users_cannot_reach_documents(new_student, make_user, anon):
    pk = upload(new_student, image())["id"]
    stranger = make_user("student")
    stranger.call("post", f"/kyc/documents/{pk}/link/", expect=404)
    stranger.call("delete", f"/kyc/documents/{pk}/", expect=404)
    assert stranger.call("get", "/kyc/documents/") == []


def test_links_work_then_expire(new_student, anon, settings):
    pk = upload(new_student, image())["id"]
    link = new_student.call("post", f"/kyc/documents/{pk}/link/", expect=200)
    response = fetch(anon, link)
    assert response.status_code == 200 and "no-store" in response["Cache-Control"]
    response.close()
    assert anon.get(link["url"][:-3] + "x/").status_code == 404
    settings.KYC_LINK_TTL_SECONDS = -1
    assert fetch(anon, link).status_code == 404


def test_link_dies_with_the_viewer(submitted, ops, anon):
    pk = KycDocument.objects.first().pk
    link = ops.call("post", f"/ops/kyc/documents/{pk}/link/", expect=200)
    assert AuditLog.objects.filter(action="kyc.view_document").count() == 1
    ops.user.is_active = False
    ops.user.save()
    assert fetch(anon, link).status_code == 404


def test_media_is_never_public(new_student, client):
    upload(new_student, image())
    name = KycDocument.objects.get().file.name
    assert not settings.MEDIA_URL.strip("/")
    for prefix in ("/", "/media/", "/static/", "/private_media/"):
        assert client.get(prefix + name).status_code == 404


def test_customers_have_no_kyc(customer):
    customer.call("post", "/kyc/submit/", expect=403)
    upload(customer, b"not even an image", expect=403)


def test_future_birth_date_rejected(new_student):
    new_student.call("patch", "/profiles/student/", {"date_of_birth": "2999-01-01"}, 400)
    profile = StudentProfile(date_of_birth=date(2000, 1, 1))
    assert profile.age_on(date(2018, 1, 1)) == 18
    assert profile.age_on(date(2017, 12, 31)) == 17


def test_availability(student, customer):
    slot = {"weekday": 1, "start_time": "09:00", "end_time": "12:00"}
    pk = student.call("post", "/profiles/student/availability/", slot, 201)["id"]
    student.call(
        "post",
        "/profiles/student/availability/",
        {**slot, "start_time": "11:00", "end_time": "13:00"},
        400,
    )
    student.call("post", "/profiles/student/availability/", {**slot, "end_time": "08:00"}, 400)
    student.call("delete", f"/profiles/student/availability/{pk}/", expect=204)
