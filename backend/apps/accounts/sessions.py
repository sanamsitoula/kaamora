"""Token transport.

Mobile clients keep the refresh token in the platform keystore and send it in
the body. Browser clients identify themselves with `X-Client: web|admin` and
get the refresh token as an HttpOnly SameSite=Strict cookie instead. The custom
header doubles as CSRF protection: a cross-site form cannot set it, and a
cross-site fetch triggers a CORS preflight that only allowed origins pass.
"""

from django.conf import settings
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied

BROWSER_CLIENTS = {"web": "ks_refresh_web", "admin": "ks_refresh_admin"}
COOKIE_PATH = "/api/v1/auth/"


def browser_client(request):
    client = request.headers.get("X-Client", "").lower()
    if client not in BROWSER_CLIENTS:
        return None
    origin = request.headers.get("Origin")
    # Per client: the public site must never be able to use an admin cookie.
    if origin not in settings.CLIENT_ORIGINS[client]:
        raise PermissionDenied("Origin not allowed.")
    return client


def attach_refresh(request, response, refresh):
    """Put the refresh token in a cookie for browsers, in the body otherwise."""
    client = browser_client(request)
    if client is None:
        response.data["refresh"] = str(refresh)
        return response
    response.set_cookie(
        BROWSER_CLIENTS[client],
        str(refresh),
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=COOKIE_PATH,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite="Strict",
    )
    return response


def read_refresh(request):
    client = browser_client(request)
    if client is None:
        token = request.data.get("refresh")
    else:
        token = request.COOKIES.get(BROWSER_CLIENTS[client])
    if not token or not isinstance(token, str):
        raise AuthenticationFailed("Please sign in again.")
    return token


def clear_refresh(request, response):
    client = browser_client(request)
    if client:
        response.delete_cookie(BROWSER_CLIENTS[client], path=COOKIE_PATH, samesite="Strict")
    return response
