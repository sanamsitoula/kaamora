from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsOperations, IsStudent

from . import services
from .models import Payment, Payout
from .reports import reconciliation
from .serializers import (
    OpsPayoutSerializer,
    PaymentSerializer,
    PayoutSerializer,
    PayPayoutSerializer,
    ReconciliationSerializer,
    RecordPaymentSerializer,
    ReverseSerializer,
)

PAYOUTS = Payout.objects.select_related("student", "booking__service", "application__shift__job")


@extend_schema(tags=["payouts"])
class PayoutListView(generics.ListAPIView):
    """The student's own earnings."""

    permission_classes = [IsStudent]
    serializer_class = PayoutSerializer
    queryset = PAYOUTS

    def get_queryset(self):
        return super().get_queryset().filter(student=self.request.user)


@extend_schema(tags=["ops: payments"])
class OpsPaymentListView(generics.ListAPIView):
    permission_classes = [IsOperations]
    serializer_class = PaymentSerializer
    queryset = Payment.objects.all()

    @extend_schema(request=RecordPaymentSerializer, responses={201: PaymentSerializer})
    def post(self, request):
        """Record money received or refunded. Entries cannot be edited later."""
        serializer = RecordPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = services.record_payment(request.user, **serializer.validated_data)
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


@extend_schema(
    tags=["ops: payments"],
    parameters=[OpenApiParameter("status", str, enum=Payout.Status.values)],
)
class OpsPayoutListView(generics.ListAPIView):
    permission_classes = [IsOperations]
    serializer_class = OpsPayoutSerializer
    queryset = PAYOUTS

    def filter_queryset(self, queryset):
        wanted = self.request.query_params.get("status")
        return queryset.filter(status=wanted) if wanted else queryset


class OpsPayoutPayView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(
        tags=["ops: payments"], request=PayPayoutSerializer, responses=OpsPayoutSerializer
    )
    def post(self, request, pk):
        serializer = PayPayoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payout = services.pay_payout(request.user, pk, **serializer.validated_data)
        return Response(OpsPayoutSerializer(PAYOUTS.get(pk=payout.pk)).data)


class OpsPaymentReverseView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(
        tags=["ops: payments"], request=ReverseSerializer, responses={201: PaymentSerializer}
    )
    def post(self, request, pk):
        """Cancel out a payment recorded by mistake. Both entries stay visible."""
        serializer = ReverseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = services.reverse_payment(request.user, pk, serializer.validated_data["note"])
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class ReconciliationView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(tags=["ops: reports"], responses=ReconciliationSerializer)
    def get(self, request):
        return Response(reconciliation())
