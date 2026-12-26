from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("business/jobs", views.JobViewSet, "business-job")
router.register("business/shifts", views.BusinessShiftViewSet, "business-shift")
router.register("business/applications", views.ApplicantViewSet, "business-application")
router.register("shifts", views.OpenShiftViewSet, "shift")
router.register("applications", views.ApplicationViewSet, "application")
router.register("ops/shifts", views.OpsShiftViewSet, "ops-shift")
urlpatterns = [
    path("ops/applications/<int:pk>/attendance/", views.OpsAttendanceView.as_view()),
    *router.urls,
]
