from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import update_last_login
from django.db import transaction
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.exceptions import AuthenticationFailed, Throttled
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.bookings.release import release_upcoming_work
from apps.common.exceptions import BusinessRuleError
from apps.common.models import audit
from apps.common.permissions import IsOperations

from . import lockout
from .deletion import delete_account
from .models import User
from .serializers import (
    DeleteAccountSerializer,
    OpsUserSerializer,
    OtpRequestedSerializer,
    OtpRequestSerializer,
    OtpVerifySerializer,
    RefreshSerializer,
    SessionSerializer,
    SetActiveSerializer,
    StaffLoginSerializer,
    UserSerializer,
)
from .services import request_otp, verify_otp
from .sessions import attach_refresh, clear_refresh, read_refresh
from .tokens import issue, revoke, revoke_all, rotate

CLIENT_HEADER = OpenApiParameter(
    "X-Client",
    str,
    OpenApiParameter.HEADER,
    enum=["web", "admin"],
    description="Browser clients send this and receive the refresh token as an HttpOnly cookie.",
)


def _start_session(request, user, **extra):
    update_last_login(None, user)
    refresh = issue(user)
    data = {"access": str(refresh.access_token), "user": UserSerializer(user).data, **extra}
    return attach_refresh(request, Response(data), refresh)


class PublicAuthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_authenticate_header(self, request):
        # With no authenticators DRF would turn every failed sign-in into a 403.
        return "Bearer"


class OtpRequestView(PublicAuthView):
    throttle_scope = "otp_request"

    @extend_schema(
        tags=["auth"], request=OtpRequestSerializer, responses={202: OtpRequestedSerializer}
    )
    def post(self, request):
        """Send a one-time code by SMS."""
        serializer = OtpRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        code = request_otp(serializer.validated_data["phone"])
        body = {"message": "Code sent.", "expires_in": settings.OTP_TTL_SECONDS}
        if settings.DEBUG and settings.OTP_DEBUG_ECHO:
            body["debug_code"] = code
        return Response(body, status=status.HTTP_202_ACCEPTED)


class OtpVerifyView(PublicAuthView):
    throttle_scope = "otp_verify"

    @extend_schema(
        tags=["auth"],
        request=OtpVerifySerializer,
        responses=SessionSerializer,
        parameters=[CLIENT_HEADER],
    )
    def post(self, request):
        """Sign in with a code. The first sign-in for a phone also needs a role."""
        serializer = OtpVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, created = verify_otp(**serializer.validated_data)
        return _start_session(request, user, is_new_user=created)


class StaffLoginView(PublicAuthView):
    throttle_scope = "staff_login"

    @extend_schema(
        tags=["auth"],
        request=StaffLoginSerializer,
        responses=SessionSerializer,
        parameters=[CLIENT_HEADER],
    )
    def post(self, request):
        """Password sign-in for operations staff only."""
        serializer = StaffLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        phone = serializer.validated_data["phone"]
        if lockout.is_locked(request, phone):
            raise Throttled(wait=lockout.WINDOW_SECONDS)
        user = authenticate(request, **serializer.validated_data)
        if user is None or not user.is_staff:
            lockout.record_failure(request, phone)
            raise AuthenticationFailed("Phone or password is incorrect.")
        lockout.record_success(request, phone)
        audit(user, "staff.login", user)
        return _start_session(request, user)


class RefreshView(PublicAuthView):
    @extend_schema(
        tags=["auth"],
        request=RefreshSerializer,
        responses=SessionSerializer,
        parameters=[CLIENT_HEADER],
    )
    def post(self, request):
        """Rotate the refresh token. The old one stops working at once."""
        refresh = rotate(read_refresh(request))
        return attach_refresh(request, Response({"access": str(refresh.access_token)}), refresh)


class LogoutView(PublicAuthView):
    @extend_schema(
        tags=["auth"], request=RefreshSerializer, responses={204: None}, parameters=[CLIENT_HEADER]
    )
    def post(self, request):
        """Revoke the refresh token. Succeeds even if it is already invalid."""
        response = Response(status=status.HTTP_204_NO_CONTENT)
        try:
            revoke(read_refresh(request))
        except AuthenticationFailed:
            pass  # Already unusable, which is what the caller wants.
        return clear_refresh(request, response)


@extend_schema(tags=["auth"])
class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class DeleteAccountView(APIView):
    @extend_schema(
        tags=["auth"],
        request=DeleteAccountSerializer,
        responses={204: None},
        parameters=[CLIENT_HEADER],
    )
    def post(self, request):
        """Delete the caller's account and personal data. This cannot be undone."""
        DeleteAccountSerializer(data=request.data).is_valid(raise_exception=True)
        delete_account(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=["ops: users"],
    parameters=[
        OpenApiParameter("role", str, enum=User.Role.values),
        OpenApiParameter("search", str, description="Part of a phone number or name."),
    ],
)
class OpsUserListView(generics.ListAPIView):
    permission_classes = [IsOperations]
    serializer_class = OpsUserSerializer
    queryset = User.objects.all()

    def get_queryset(self):
        users = super().get_queryset()
        if role := self.request.query_params.get("role"):
            users = users.filter(role=role)
        if search := self.request.query_params.get("search"):
            users = users.filter(phone__contains=search) | users.filter(full_name__icontains=search)
        return users


class OpsUserActiveView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(tags=["ops: users"], request=SetActiveSerializer, responses=OpsUserSerializer)
    def post(self, request, pk):
        """Suspend or restore an account. Suspension also revokes its sessions."""
        serializer = SetActiveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            rows = User.objects.select_for_update(no_key=True)
            user = generics.get_object_or_404(rows, pk=pk)
            if user.is_staff:
                raise BusinessRuleError("Staff accounts are managed in Django admin.")
            user.is_active = serializer.validated_data["is_active"]
            user.save(update_fields=["is_active"])
            if not user.is_active:
                revoke_all(user)
            audit(request.user, "user.set_active", user, **serializer.validated_data)
        # After the commit: work is locked before users everywhere else. If this is
        # interrupted, suspending the account again finishes the job.
        if not user.is_active:
            release_upcoming_work(user, request.user, "Account suspended")
        return Response(OpsUserSerializer(user).data)
