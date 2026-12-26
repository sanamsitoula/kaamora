"""Structured logs with a request id, and error alerts that carry no personal data."""

import hashlib
import json
import logging
import re
import time
import uuid
from contextvars import ContextVar

from django.core.cache import cache
from django.core.mail import mail_admins

request_id = ContextVar("request_id", default="")
access_log = logging.getLogger("kaamsathi.access")
SIGNED_FILE_PREFIX = "/api/v1/kyc/files/"
SIGNED_FILE = re.compile(re.escape(SIGNED_FILE_PREFIX) + r"[^/\s\"']+")
ALERT_INTERVAL_SECONDS = 300


def redact(text):
    return SIGNED_FILE.sub(SIGNED_FILE_PREFIX + "[redacted]", text)


class RedactSignedLinks(logging.Filter):
    """Django logs the path of failed requests, which can hold a live KYC link."""

    def filter(self, record):
        message = record.getMessage()
        if SIGNED_FILE_PREFIX in message:
            record.msg, record.args = redact(message), ()
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record):
        entry = {
            "time": self.formatTime(record),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": request_id.get(),
            **getattr(record, "fields", {}),
        }
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, default=str)


class RequestLogMiddleware:
    """One line per request. Never logs bodies, query strings or signed links."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = request_id.set(uuid.uuid4().hex)
        started = time.monotonic()
        try:
            response = self.get_response(request)
            response["X-Request-ID"] = request_id.get()
            fields = {
                "method": request.method,
                "path": redact(request.path),
                "status": response.status_code,
                "duration_ms": round((time.monotonic() - started) * 1000),
            }
            access_log.info("request", extra={"fields": fields})
            return response
        finally:
            request_id.reset(token)


def _first_time(key):
    try:
        return cache.add(key, 1, ALERT_INTERVAL_SECONDS)
    except Exception:
        # The cache being down is itself worth an email.
        return True


class AlertHandler(logging.Handler):
    """Email ADMINS about errors, at most once per distinct error every 5 minutes.

    Django's AdminEmailHandler attaches request data, which here could include
    phone numbers and codes. This sends only the traceback and the request id.
    """

    def emit(self, record):
        try:
            trace = logging.Formatter().formatException(record.exc_info) if record.exc_info else ""
            # Drop the exception's own message: database errors quote row values.
            frames = "\n".join(line for line in trace.splitlines() if line.startswith("  "))
            signature = f"{record.name}:{record.levelno}:{frames or record.msg}"
            key = "alert:" + hashlib.sha256(signature.encode()).hexdigest()
            if not _first_time(key):
                return
            kind = record.exc_info[0].__name__ if record.exc_info else record.levelname
            body = f"Request id: {request_id.get()}\nLogger: {record.name}\n\n"
            mail_admins(f"Error: {kind}", body + frames, fail_silently=False)
        except Exception:
            self.handleError(record)
