from django.conf import settings
from django.db import transaction
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AuditLog, PlatformConfig, audit
from .permissions import IsOperations
from .serializers import (
    AppVersionSerializer,
    AuditLogSerializer,
    HealthSerializer,
    PlatformConfigSerializer,
    SummarySerializer,
)


class HealthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = []

    @extend_schema(tags=["system"], responses=HealthSerializer)
    def get(self, request):
        # HealthMiddleware answers first. This view puts the endpoint in the schema.
        return Response({"status": "ok"})


class AppVersionView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["system"],
        responses=AppVersionSerializer,
        parameters=[
            OpenApiParameter("platform", str, required=True, enum=list(settings.APP_VERSIONS))
        ],
    )
    def get(self, request):
        """Apps older than `minimum_version` must ask the user to update."""
        versions = settings.APP_VERSIONS.get(request.query_params.get("platform"))
        if versions is None:
            raise ValidationError({"platform": ["Use android or ios."]})
        return Response({**versions, "privacy_policy_url": settings.PRIVACY_POLICY_URL})


@extend_schema(tags=["ops: settings"])
class ConfigView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsOperations]
    serializer_class = PlatformConfigSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        PlatformConfig.load()
        rows = PlatformConfig.objects
        return (rows.select_for_update() if self.request.method == "PATCH" else rows).get(pk=1)

    @transaction.atomic
    def patch(self, request, *args, **kwargs):
        return super().patch(request, *args, **kwargs)

    def perform_update(self, serializer):
        audit(self.request.user, "config.update", serializer.save(), **serializer.validated_data)


@extend_schema(tags=["ops: reports"])
class AuditLogView(generics.ListAPIView):
    permission_classes = [IsOperations]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related("actor")


class SummaryView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(tags=["ops: reports"], responses=SummarySerializer)
    def get(self, request):
        """Counts for the operations home screen."""
        from apps.bookings.models import Booking
        from apps.payments.models import Payout
        from apps.profiles.models import BusinessProfile, StudentProfile
        from apps.reviews.models import Dispute
        from apps.staffing.models import Shift

        bookings = Booking.objects
        return Response(
            {
                "pending_kyc": sum(
                    model.objects.filter(verification_status="pending").count()
                    for model in (StudentProfile, BusinessProfile)
                ),
                "unassigned_bookings": bookings.filter(status="requested").count(),
                "active_bookings": bookings.filter(
                    status__in=["assigned", "accepted", "in_progress"]
                ).count(),
                "completed_bookings": bookings.filter(status="completed").count(),
                "open_shifts": Shift.objects.filter(status="open").count(),
                "pending_payouts": Payout.objects.filter(status="pending").count(),
                "open_disputes": Dispute.objects.filter(status="open").count(),
            }
        )
