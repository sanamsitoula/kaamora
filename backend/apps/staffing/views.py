from django.db.models import Count, Prefetch, Q
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsBusiness, IsOperations, IsStudent

from . import services
from .models import Application, Job, Shift
from .serializers import (
    ApplicantSerializer,
    ApplicationSerializer,
    BusinessShiftSerializer,
    CorrectAttendanceSerializer,
    JobSerializer,
    ShiftCreateSerializer,
    ShiftSerializer,
)

SHIFTS = (
    Shift.objects.select_related("job__zone", "job__business__business_profile")
    .annotate(
        approved_count=Count(
            "applications",
            filter=Q(
                applications__status__in=[Application.Status.APPROVED, Application.Status.COMPLETED]
            ),
        )
    )
    .order_by("starts_at", "id")
)
BUSINESS_SHIFTS = SHIFTS.prefetch_related("payments__reverses")


@extend_schema(tags=["business: jobs"])
class JobViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    lookup_value_regex = r"\d+"
    permission_classes = [IsBusiness]
    serializer_class = JobSerializer
    queryset = Job.objects.select_related("category", "zone")

    def get_queryset(self):
        return super().get_queryset().filter(business=self.request.user)

    def perform_create(self, serializer):
        serializer.instance = services.create_job(self.request.user, **serializer.validated_data)

    @extend_schema(request=None, responses=JobSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk):
        return Response(JobSerializer(services.close_job(request.user, pk)).data)

    @extend_schema(request=ShiftCreateSerializer, responses={201: BusinessShiftSerializer})
    @action(detail=True, methods=["post"])
    def shifts(self, request, pk):
        serializer = ShiftCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        shift = services.create_shift(request.user, pk, **serializer.validated_data)
        data = BusinessShiftSerializer(BUSINESS_SHIFTS.get(pk=shift.pk)).data
        return Response(data, status.HTTP_201_CREATED)


@extend_schema(tags=["business: shifts"])
class BusinessShiftViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    lookup_value_regex = r"\d+"
    permission_classes = [IsBusiness]
    serializer_class = BusinessShiftSerializer
    queryset = BUSINESS_SHIFTS.order_by("-starts_at", "-id")

    def get_queryset(self):
        return super().get_queryset().filter(job__business=self.request.user)

    def _shift(self, shift):
        return Response(BusinessShiftSerializer(BUSINESS_SHIFTS.get(pk=shift.pk)).data)

    @extend_schema(responses=ApplicantSerializer(many=True), filters=False)
    @action(detail=True, pagination_class=None)
    def applications(self, request, pk):
        rows = self.get_object().applications.select_related("student__student_profile")
        return Response(ApplicantSerializer(rows, many=True).data)

    @extend_schema(request=None, responses=BusinessShiftSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk):
        """Settle the shift after it ends. Creates the student payouts."""
        return self._shift(services.close_shift(request.user, pk))

    @extend_schema(request=None, responses=BusinessShiftSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk):
        return self._shift(services.cancel_shift(request.user, pk))


@extend_schema(tags=["business: applicants"])
class ApplicantViewSet(viewsets.GenericViewSet):
    lookup_value_regex = r"\d+"
    permission_classes = [IsBusiness]
    serializer_class = ApplicantSerializer
    queryset = Application.objects.none()
    lookup_value_regex = r"\d+"

    def _respond(self, application):
        return Response(ApplicantSerializer(application).data)

    @extend_schema(request=None, responses=ApplicantSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk: int):
        return self._respond(services.decide(request.user, pk, approve=True))

    @extend_schema(request=None, responses=ApplicantSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk: int):
        return self._respond(services.decide(request.user, pk, approve=False))

    @extend_schema(request=None, responses=ApplicantSerializer)
    @action(detail=True, methods=["post"], url_path="no-show")
    def no_show(self, request, pk: int):
        return self._respond(services.mark_no_show(request.user, pk))


@extend_schema(tags=["student: shifts"])
class OpenShiftViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Upcoming shifts from verified businesses."""

    lookup_value_regex = r"\d+"
    permission_classes = [IsStudent]
    serializer_class = ShiftSerializer
    queryset = SHIFTS

    def get_queryset(self):
        shifts = (
            super()
            .get_queryset()
            .filter(
                status=Shift.Status.OPEN,
                starts_at__gt=timezone.now(),
                job__business__is_active=True,
                job__business__business_profile__verification_status="approved",
            )
        )
        zone = self.request.query_params.get("zone", "")
        return shifts.filter(job__zone=zone) if zone.isdecimal() else shifts

    @extend_schema(parameters=[OpenApiParameter("zone", int)])
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(request=None, responses={201: ApplicationSerializer})
    @action(detail=True, methods=["post"])
    def apply(self, request, pk):
        self.get_object()
        application = services.apply(request.user, pk)
        return Response(_own(application), status.HTTP_201_CREATED)


def _own(application):
    application.shift = SHIFTS.get(pk=application.shift_id)
    return ApplicationSerializer(application).data


@extend_schema(tags=["student: applications"])
class ApplicationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsStudent]
    serializer_class = ApplicationSerializer
    queryset = Application.objects.none()
    lookup_value_regex = r"\d+"

    def get_queryset(self):
        return Application.objects.filter(student=self.request.user).prefetch_related(
            Prefetch("shift", queryset=SHIFTS)
        )

    @extend_schema(request=None, responses=ApplicationSerializer)
    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk: int):
        return Response(_own(services.withdraw(request.user, pk)))

    @extend_schema(request=None, responses=ApplicationSerializer)
    @action(detail=True, methods=["post"], url_path="check-in")
    def check_in(self, request, pk: int):
        return Response(_own(services.check_in(request.user, pk)))

    @extend_schema(request=None, responses=ApplicationSerializer)
    @action(detail=True, methods=["post"], url_path="check-out")
    def check_out(self, request, pk: int):
        return Response(_own(services.check_out(request.user, pk)))


@extend_schema(tags=["ops: shifts"])
class OpsShiftViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    lookup_value_regex = r"\d+"
    permission_classes = [IsOperations]
    serializer_class = BusinessShiftSerializer
    queryset = BUSINESS_SHIFTS.order_by("-starts_at", "-id")

    def filter_queryset(self, queryset):
        wanted = self.request.query_params.get("status")
        return queryset.filter(status=wanted) if wanted else queryset

    @extend_schema(parameters=[OpenApiParameter("status", str, enum=Shift.Status.values)])
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(responses=ApplicantSerializer(many=True), filters=False)
    @action(detail=True, pagination_class=None)
    def applications(self, request, pk):
        shift = get_object_or_404(Shift, pk=pk)
        rows = shift.applications.select_related("student__student_profile")
        return Response(ApplicantSerializer(rows, many=True).data)

    @extend_schema(request=None, responses=BusinessShiftSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk):
        """Close a shift the business has not closed."""
        services.close_shift(request.user, pk)
        return Response(BusinessShiftSerializer(BUSINESS_SHIFTS.get(pk=pk)).data)

    @extend_schema(request=None, responses=BusinessShiftSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk):
        services.cancel_shift(request.user, pk)
        return Response(BusinessShiftSerializer(BUSINESS_SHIFTS.get(pk=pk)).data)


class OpsAttendanceView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(
        tags=["ops: shifts"], request=CorrectAttendanceSerializer, responses=ApplicantSerializer
    )
    def post(self, request, pk):
        """Set the minutes to pay one student. Updates the payout and the bill."""
        serializer = CorrectAttendanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = services.correct_attendance(request.user, pk, **serializer.validated_data)
        return Response(ApplicantSerializer(application).data)
