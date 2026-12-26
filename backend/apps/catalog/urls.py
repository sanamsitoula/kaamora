from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("catalog/zones", views.ZoneViewSet, "zone")
router.register("catalog/categories", views.CategoryViewSet, "category")
router.register("catalog/services", views.ServiceViewSet, "service")
router.register("ops/zones", views.OpsZoneViewSet, "ops-zone")
router.register("ops/categories", views.OpsCategoryViewSet, "ops-category")
router.register("ops/services", views.OpsServiceViewSet, "ops-service")
urlpatterns = router.urls
