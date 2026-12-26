from django.urls import path

from . import views

urlpatterns = [
    path("payouts/", views.PayoutListView.as_view()),
    path("ops/payments/", views.OpsPaymentListView.as_view()),
    path("ops/payments/<int:pk>/reverse/", views.OpsPaymentReverseView.as_view()),
    path("ops/payouts/", views.OpsPayoutListView.as_view()),
    path("ops/payouts/<int:pk>/pay/", views.OpsPayoutPayView.as_view()),
    path("ops/reports/reconciliation/", views.ReconciliationView.as_view()),
]
