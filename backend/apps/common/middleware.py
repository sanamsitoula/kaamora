from django.db import DatabaseError, connection
from django.http import JsonResponse

HEALTH_PATH = "/api/v1/health/"


class HealthMiddleware:
    """Answer load balancer checks before the host and HTTPS rules.

    A load balancer calls the container by IP address over plain HTTP, which those
    rules refuse. The answer reveals nothing beyond up or down.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path != HEALTH_PATH or request.method not in {"GET", "HEAD"}:
            return self.get_response(request)
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except DatabaseError:
            return JsonResponse({"status": "unavailable"}, status=503)
        return JsonResponse({"status": "ok"}, headers={"Cache-Control": "no-store"})


class ApiSafetyMiddleware:
    """Reject NUL bytes, which PostgreSQL cannot store, and forbid caching."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        values = [value for key in request.GET for value in request.GET.getlist(key)]
        if "\x00" in request.path or any("\x00" in value for value in values):
            body = {"code": "bad_request", "message": "Invalid characters.", "fields": {}}
            return JsonResponse({"error": body}, status=400)
        response = self.get_response(request)
        if request.path.startswith("/api/v1/"):
            response.headers.setdefault("Cache-Control", "private, no-store")
        return response
