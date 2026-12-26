from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("kyc/documents", views.KycDocumentViewSet, "kyc-document")
urlpatterns = [
    path("kyc/status/", views.KycStatusView.as_view()),
    path("kyc/submit/", views.KycSubmitView.as_view()),
    path("kyc/documents/<int:pk>/link/", views.KycDocumentLinkView.as_view()),
    path("kyc/files/<str:token>/", views.KycFileView.as_view(), name="kyc-file"),
    path("ops/kyc/", views.OpsKycListView.as_view()),
    path("ops/kyc/<int:user_id>/approve/", views.OpsKycApproveView.as_view()),
    path("ops/kyc/<int:user_id>/reject/", views.OpsKycRejectView.as_view()),
    path("ops/kyc/documents/<int:pk>/link/", views.OpsKycDocumentLinkView.as_view()),
    *router.urls,
]
