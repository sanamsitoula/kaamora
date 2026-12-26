"""Authorisation sweep: every endpoint in the schema, not a hand-kept list."""

import pytest
from drf_spectacular.generators import SchemaGenerator

pytestmark = pytest.mark.django_db
PUBLIC = ("/auth/", "/health/", "/app-version/", "/catalog/", "/kyc/files/")
METHODS = {"get", "post", "patch", "put", "delete"}


def endpoints():
    schema = SchemaGenerator().get_schema(request=None, public=True)
    for path, item in schema["paths"].items():
        for method in METHODS & item.keys():
            url = path.removeprefix("/api/v1")
            for name in ("{id}", "{user_id}"):
                url = url.replace(name, "1")
            yield method, url


def test_everything_needs_sign_in_unless_listed(anon):
    checked = 0
    for method, url in endpoints():
        if url.startswith(PUBLIC) or url.startswith("/api/"):
            continue
        assert getattr(anon, method)(f"/api/v1{url}").status_code == 401, (method, url)
        checked += 1
    assert checked > 50


def test_ops_endpoints_refuse_every_other_role(customer, student, business):
    ops_urls = [(m, u) for m, u in endpoints() if u.startswith("/ops/")]
    assert len(ops_urls) > 25
    for client in (customer, student, business):
        for method, url in ops_urls:
            code = getattr(client, method)(f"/api/v1{url}", {}, format="json").status_code
            assert code == 403, (client.user.role, method, url, code)


def test_role_endpoints_refuse_other_roles(customer, student, business):
    for client, path in [
        (customer, "/business/jobs/"),
        (student, "/business/shifts/"),
        (customer, "/shifts/"),
        (business, "/payouts/"),
        (business, "/profiles/student/"),
        (student, "/profiles/customer/"),
    ]:
        client.call("get", path, expect=403)


def test_docs_and_schema(anon, client):
    assert client.get("/api/schema/").status_code == 200
    page = client.get("/api/docs/")
    assert page.status_code == 200
    assert "script-src 'self'" in page["Content-Security-Policy"]
