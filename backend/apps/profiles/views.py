from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import generics, mixins, viewsets

from apps.common.exceptions import BusinessRuleError
from apps.common.permissions import IsBusiness, IsCustomer, IsStudent

from .models import Availability
from .serializers import (
    AvailabilitySerializer,
    BusinessProfileSerializer,
    CustomerProfileSerializer,
    StudentProfileSerializer,
)
from .services import get_profile

MAX_SLOTS = 50


class OwnProfileView(generics.RetrieveUpdateAPIView):
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return get_profile(self.request.user, lock=self.request.method == "PATCH")

    @transaction.atomic
    def patch(self, request, *args, **kwargs):
        # The row lock keeps an edit from slipping in beside a KYC submission.
        return super().patch(request, *args, **kwargs)


@extend_schema(tags=["profiles"])
class StudentProfileView(OwnProfileView):
    permission_classes = [IsStudent]
    serializer_class = StudentProfileSerializer


@extend_schema(tags=["profiles"])
class CustomerProfileView(OwnProfileView):
    permission_classes = [IsCustomer]
    serializer_class = CustomerProfileSerializer


@extend_schema(tags=["profiles"])
class BusinessProfileView(OwnProfileView):
    permission_classes = [IsBusiness]
    serializer_class = BusinessProfileSerializer


@extend_schema(tags=["profiles"])
class AvailabilityViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsStudent]
    serializer_class = AvailabilitySerializer
    pagination_class = None
    queryset = Availability.objects.none()

    def get_queryset(self):
        return Availability.objects.filter(student=self.request.user)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        # One request at a time per student, so overlapping slots cannot both pass.
        get_profile(request.user, lock=True)
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        if self.get_queryset().count() >= MAX_SLOTS:
            raise BusinessRuleError(f"You can keep at most {MAX_SLOTS} slots.")
        serializer.save(student=self.request.user)
