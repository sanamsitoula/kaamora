from django.urls import path

from . import views

urlpatterns = [
    path("health/", views.HealthView.as_view()),
    path("app-version/", views.AppVersionView.as_view()),
    path("ops/config/", views.ConfigView.as_view()),
    path("ops/audit-log/", views.AuditLogView.as_view()),
    path("ops/reports/summary/", views.SummaryView.as_view()),
]
