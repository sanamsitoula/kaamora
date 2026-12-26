"""One error envelope for every endpoint: {"error": {code, message, fields}}."""

import logging

from django.db import OperationalError
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


class Busy(APIException):
    """The database gave up waiting. Safe to retry."""

    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "The service is busy. Please try again."
    default_code = "busy"


class BusinessRuleError(APIException):
    """A valid request that the current state or a business rule forbids."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "This action is not allowed right now."
    default_code = "conflict"


def _first_message(detail):
    while isinstance(detail, (list, dict)):
        if not detail:
            return "Invalid request."
        detail = detail[0] if isinstance(detail, list) else next(iter(detail.values()))
    return str(detail)


def _as_fields(detail):
    if isinstance(detail, dict):
        return detail
    return {"non_field_errors": detail if isinstance(detail, list) else [detail]}


def api_exception_handler(exc, context):
    if isinstance(exc, OperationalError):
        logger.error("database unavailable", exc_info=exc)
        exc = Busy()
    response = exception_handler(exc, context)
    if response is None:
        return None
    if isinstance(exc, ValidationError):
        body = {
            "code": "validation_error",
            "message": _first_message(exc.detail),
            "fields": _as_fields(exc.detail),
        }
    else:
        detail = response.data.get("detail", "") if isinstance(response.data, dict) else ""
        body = {
            "code": getattr(detail, "code", None) or "error",
            "message": str(detail) or "Request failed.",
            "fields": {},
        }
    response.data = {"error": body}
    return response
