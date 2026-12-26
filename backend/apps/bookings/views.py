from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.permissions import IsCustomer, IsOperations, IsStudent

from . import services
from .eligibility import candidates
from .models import Booking
from .serializers import (
    AssignSerializer,
    BookingCreateSerializer,
    BookingSerializer,
    CandidateSerializer,
    NoteSerializer,
    QuoteRequestSerializer,
    QuoteSerializer,
    SettleSerializer,
)

STATUS_FILTER = OpenApiParameter("status", str, enum=Booking.Status.values)


class BookingReadViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = BookingSerializer
    lookup_value_regex = r"\d+"
    queryset = Booking.objects.select_related(
        "service", "zone", "customer", "student"
    ).prefetch_related("events", "payments__reverses", "reviews")

    def filter_queryset(self, queryset):
        wanted = self.request.query_params.get("status")
        return queryset.filter(status=wanted) if wanted else queryset

    def _respond(self, booking, code=status.HTTP_200_OK):
        fresh = BookingReadViewSet.queryset.get(pk=booking.pk)
        return Response(BookingSerializer(fresh, context={"request": self.request}).data, code)

    def _note(self):
        serializer = NoteSerializer(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data["note"]


@extend_schema(tags=["bookings"])
class BookingViewSet(BookingReadViewSet):
    """The caller's own bookings: made as a customer, or assigned as a student."""

    def get_queryset(self):
        user = self.request.user
        return super().get_queryset().filter(Q(customer=user) | Q(student=user))

    @extend_schema(parameters=[STATUS_FILTER])
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        request=BookingCreateSerializer,
        responses={201: BookingSerializer},
        parameters=[
            OpenApiParameter(
                "Idempotency-Key",
                OpenApiTypes.UUID,
                OpenApiParameter.HEADER,
                description="Repeat a request with the same key to get the same booking back.",
            )
        ],
    )
    def create(self, request):
        key = serializers.UUIDField(required=False, allow_null=True).run_validation(
            request.headers.get("Idempotency-Key")
        )
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = services.create_booking(
            request.user, idempotency_key=key, **serializer.validated_data
        )
        return self._respond(booking, status.HTTP_201_CREATED)

    @extend_schema(request=QuoteRequestSerializer, responses=QuoteSerializer)
    @action(detail=False, methods=["post"], permission_classes=[IsCustomer])
    def quote(self, request):
        """Price a booking without creating it."""
        serializer = QuoteRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        price, _ = services.quote(**serializer.validated_data)
        return Response({"price_paisa": price})

    @extend_schema(request=None, responses=BookingSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsStudent])
    def accept(self, request, pk):
        return self._respond(services.accept(self.get_object().pk, request.user))

    @extend_schema(request=NoteSerializer, responses={204: None})
    @action(detail=True, methods=["post"], permission_classes=[IsStudent])
    def decline(self, request, pk):
        services.unassign(self.get_object().pk, request.user, self._note())
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(request=None, responses=BookingSerializer)
    @action(detail=True, methods=["post"], url_path="check-in", permission_classes=[IsStudent])
    def check_in(self, request, pk):
        return self._respond(services.start(self.get_object().pk, request.user))

    @extend_schema(request=None, responses=BookingSerializer)
    @action(detail=True, methods=["post"], url_path="check-out", permission_classes=[IsStudent])
    def check_out(self, request, pk):
        return self._respond(services.complete(self.get_object().pk, request.user))

    @extend_schema(request=NoteSerializer, responses=BookingSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsCustomer])
    def cancel(self, request, pk):
        return self._respond(services.cancel(self.get_object().pk, request.user, self._note()))

    def get_permissions(self):
        if self.action == "create":
            return [IsCustomer()]
        return super().get_permissions()


@extend_schema(tags=["ops: bookings"])
class OpsBookingViewSet(BookingReadViewSet):
    permission_classes = [IsOperations]

    @extend_schema(parameters=[STATUS_FILTER])
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(responses=CandidateSerializer(many=True), filters=False)
    @action(detail=True, pagination_class=None)
    def candidates(self, request, pk):
        """Verified students who are free, best match first."""
        return Response(CandidateSerializer(candidates(self.get_object()), many=True).data)

    @extend_schema(request=AssignSerializer, responses=BookingSerializer)
    @action(detail=True, methods=["post"])
    def assign(self, request, pk):
        serializer = AssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._respond(
            services.assign(pk, request.user, serializer.validated_data["student"])
        )

    @extend_schema(request=NoteSerializer, responses=BookingSerializer)
    @action(detail=True, methods=["post"])
    def unassign(self, request, pk):
        return self._respond(services.unassign(pk, request.user, self._note()))

    @extend_schema(request=SettleSerializer, responses=BookingSerializer)
    @action(detail=True, methods=["post"])
    def settle(self, request, pk):
        """Set the final bill and payout after partial work, a missed check-in or a dispute."""
        serializer = SettleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._respond(services.settle(pk, request.user, **serializer.validated_data))

    @extend_schema(request=None, responses=BookingSerializer)
    @action(detail=True, methods=["post"])
    def complete(self, request, pk):
        return self._respond(services.complete(pk, request.user))

    @extend_schema(request=NoteSerializer, responses=BookingSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk):
        return self._respond(services.cancel(pk, request.user, self._note()))
