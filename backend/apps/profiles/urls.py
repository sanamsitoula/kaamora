from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("profiles/student/availability", views.AvailabilityViewSet, "availability")
urlpatterns = [
    path("profiles/student/", views.StudentProfileView.as_view()),
    path("profiles/customer/", views.CustomerProfileView.as_view()),
    path("profiles/business/", views.BusinessProfileView.as_view()),
    *router.urls,
]
