from drf_spectacular.utils import extend_schema
from rest_framework import mixins, viewsets
from rest_framework.permissions import AllowAny

from apps.common.models import audit
from apps.common.permissions import IsOperations

from .models import Category, Service, Zone
from .serializers import CategorySerializer, ServiceSerializer, ZoneSerializer


def serializer_changes(serializer):
    """Validated input as JSON-safe values for the audit log."""
    return {key: getattr(value, "pk", value) for key, value in serializer.validated_data.items()}


class PublicListViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Small reference lists, returned whole."""

    permission_classes = [AllowAny]
    pagination_class = None


@extend_schema(tags=["catalog"])
class ZoneViewSet(PublicListViewSet):
    queryset = Zone.objects.filter(is_active=True)
    serializer_class = ZoneSerializer


@extend_schema(tags=["catalog"])
class CategoryViewSet(PublicListViewSet):
    queryset = Category.objects.filter(is_active=True)
    serializer_class = CategorySerializer


@extend_schema(tags=["catalog"])
class ServiceViewSet(PublicListViewSet):
    queryset = Service.objects.filter(is_active=True, category__is_active=True).select_related(
        "category"
    )
    serializer_class = ServiceSerializer


class OpsCatalogViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """No delete: past bookings reference these rows, so retire with is_active."""

    permission_classes = [IsOperations]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def perform_create(self, serializer):
        audit(
            self.request.user, "catalog.create", serializer.save(), **serializer_changes(serializer)
        )

    def perform_update(self, serializer):
        audit(
            self.request.user, "catalog.update", serializer.save(), **serializer_changes(serializer)
        )


@extend_schema(tags=["ops: catalog"])
class OpsZoneViewSet(OpsCatalogViewSet):
    queryset = Zone.objects.all()
    serializer_class = ZoneSerializer


@extend_schema(tags=["ops: catalog"])
class OpsCategoryViewSet(OpsCatalogViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


@extend_schema(tags=["ops: catalog"])
class OpsServiceViewSet(OpsCatalogViewSet):
    queryset = Service.objects.select_related("category")
    serializer_class = ServiceSerializer
