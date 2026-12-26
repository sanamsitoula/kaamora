from django.urls import path

from . import views

urlpatterns = [
    path("reviews/", views.ReviewListView.as_view()),
    path("disputes/", views.DisputeListView.as_view()),
    path("ops/disputes/", views.OpsDisputeListView.as_view()),
    path("ops/disputes/<int:pk>/resolve/", views.OpsDisputeResolveView.as_view()),
]
