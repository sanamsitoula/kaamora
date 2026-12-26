from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsOperations

from . import services
from .models import Dispute, Review
from .serializers import (
    DisputeCreateSerializer,
    DisputeSerializer,
    OpsDisputeSerializer,
    ResolveSerializer,
    ReviewCreateSerializer,
    ReviewSerializer,
)


@extend_schema(tags=["reviews"])
class ReviewListView(generics.ListAPIView):
    """Reviews other people left about the caller."""

    serializer_class = ReviewSerializer
    queryset = Review.objects.none()

    def get_queryset(self):
        return Review.objects.filter(subject=self.request.user)

    @extend_schema(request=ReviewCreateSerializer, responses={201: ReviewSerializer})
    def post(self, request):
        serializer = ReviewCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        review = services.add_review(request.user, data["booking"], data["rating"], data["comment"])
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


@extend_schema(tags=["disputes"])
class DisputeListView(generics.ListAPIView):
    serializer_class = DisputeSerializer
    queryset = Dispute.objects.none()

    def get_queryset(self):
        return Dispute.objects.filter(raised_by=self.request.user)

    @extend_schema(request=DisputeCreateSerializer, responses={201: DisputeSerializer})
    def post(self, request):
        """Raise a dispute. Payouts for that work wait until it is resolved."""
        serializer = DisputeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dispute = services.raise_dispute(request.user, **serializer.validated_data)
        return Response(DisputeSerializer(dispute).data, status=status.HTTP_201_CREATED)


@extend_schema(
    tags=["ops: disputes"],
    parameters=[OpenApiParameter("status", str, enum=Dispute.Status.values)],
)
class OpsDisputeListView(generics.ListAPIView):
    permission_classes = [IsOperations]
    serializer_class = OpsDisputeSerializer
    queryset = Dispute.objects.select_related("raised_by")

    def filter_queryset(self, queryset):
        wanted = self.request.query_params.get("status")
        return queryset.filter(status=wanted) if wanted else queryset


class OpsDisputeResolveView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(
        tags=["ops: disputes"], request=ResolveSerializer, responses=OpsDisputeSerializer
    )
    def post(self, request, pk):
        serializer = ResolveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dispute = services.resolve_dispute(
            request.user, pk, serializer.validated_data["resolution"]
        )
        return Response(OpsDisputeSerializer(dispute).data)
