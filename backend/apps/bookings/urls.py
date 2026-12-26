from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("bookings", views.BookingViewSet, "booking")
router.register("ops/bookings", views.OpsBookingViewSet, "ops-booking")
urlpatterns = router.urls
