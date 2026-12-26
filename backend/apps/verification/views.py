from django.conf import settings
from django.db.models import QuerySet
from django.http import FileResponse, Http404
from django.urls import reverse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, mixins, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.common.models import audit
from apps.common.permissions import IsBusiness, IsOperations, IsStudent
from apps.profiles.models import BusinessProfile, StudentProfile, VerificationStatus
from apps.profiles.services import get_kyc_profile

from . import services
from .models import KycDocument
from .serializers import (
    FileLinkSerializer,
    KycDocumentSerializer,
    KycStatusSerializer,
    KycUploadSerializer,
    OpsKycSerializer,
    RejectSerializer,
)

MULTIPART_OVERHEAD = 100 * 1024


def _link_response(request, document):
    path = reverse("kyc-file", args=[services.make_link_token(document, request.user)])
    return Response(
        {"url": request.build_absolute_uri(path), "expires_in": settings.KYC_LINK_TTL_SECONDS}
    )


class KycStatusView(APIView):
    @extend_schema(tags=["kyc"], responses=KycStatusSerializer)
    def get(self, request):
        return Response(KycStatusSerializer(get_kyc_profile(request.user)).data)


class KycSubmitView(APIView):
    @extend_schema(tags=["kyc"], request=None, responses=KycStatusSerializer)
    def post(self, request):
        """Send the profile and documents to operations for review."""
        return Response(KycStatusSerializer(services.submit(request.user)).data)


@extend_schema(tags=["kyc"])
class KycDocumentViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = KycDocumentSerializer
    permission_classes = [IsStudent | IsBusiness]
    pagination_class = None
    queryset = KycDocument.objects.none()

    def get_queryset(self) -> QuerySet:
        return KycDocument.objects.filter(user=self.request.user)

    def get_parsers(self):
        if self.request is None or self.request.method == "POST":
            return [MultiPartParser()]
        return super().get_parsers()

    def get_throttles(self):
        self.throttle_scope = "kyc_upload" if self.action == "create" else None
        return super().get_throttles()

    @extend_schema(
        request={"multipart/form-data": KycUploadSerializer},
        responses={201: KycDocumentSerializer},
    )
    def create(self, request):
        # Checked before the body is read, so an oversized upload costs nothing.
        length = int(request.META.get("CONTENT_LENGTH") or 0)
        if length > settings.KYC_MAX_FILE_BYTES + MULTIPART_OVERHEAD:
            raise ValidationError({"file": ["The file is larger than 5 MB."]})
        serializer = KycUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        document = services.add_document(
            request.user, serializer.validated_data["doc_type"], serializer.validated_data["file"]
        )
        return Response(KycDocumentSerializer(document).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        services.delete_document(self.request.user, instance)


class KycDocumentLinkView(APIView):
    @extend_schema(tags=["kyc"], request=None, responses=FileLinkSerializer)
    def post(self, request, pk):
        """Get a short-lived link to one of your own documents."""
        document = generics.get_object_or_404(KycDocument, pk=pk, user=request.user)
        return _link_response(request, document)


class KycFileView(APIView):
    """The signature in the URL is the authorisation, so a browser can open it."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["kyc"], responses={(200, "application/octet-stream"): OpenApiTypes.BINARY})
    def get(self, request, token):
        document = services.resolve_link_token(token)
        if document is None:
            raise Http404
        response = FileResponse(
            document.file.open("rb"),
            filename=f"{document.doc_type}-{document.pk}{document.extension}",
            content_type=document.content_type,
        )
        response["Cache-Control"] = "private, no-store"
        response["Referrer-Policy"] = "no-referrer"
        return response


class OpsKycListView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(
        tags=["ops: kyc"],
        operation_id="ops_kyc_list",
        responses=OpsKycSerializer(many=True),
        parameters=[
            OpenApiParameter("status", str, enum=VerificationStatus.values, default="pending")
        ],
    )
    def get(self, request):
        """The oldest 100 submissions with this status."""
        wanted = request.query_params.get("status", VerificationStatus.PENDING)
        rows = []
        for model in (StudentProfile, BusinessProfile):
            rows += (
                model.objects.filter(verification_status=wanted, submitted_at__isnull=False)
                .select_related("user")
                .prefetch_related("user__kyc_documents")
                .order_by("submitted_at")[:100]
            )
        rows.sort(key=lambda row: row.submitted_at)
        return Response(OpsKycSerializer(rows[:100], many=True).data)


class OpsKycReviewView(APIView):
    permission_classes = [IsOperations]
    approve = True

    def _review(self, request, user_id, note=""):
        user = generics.get_object_or_404(User, pk=user_id)
        profile = services.review(request.user, user, self.approve, note)
        return Response(OpsKycSerializer(profile).data)


class OpsKycApproveView(OpsKycReviewView):
    @extend_schema(tags=["ops: kyc"], request=None, responses=OpsKycSerializer)
    def post(self, request, user_id):
        return self._review(request, user_id)


class OpsKycRejectView(OpsKycReviewView):
    approve = False

    @extend_schema(tags=["ops: kyc"], request=RejectSerializer, responses=OpsKycSerializer)
    def post(self, request, user_id):
        serializer = RejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._review(request, user_id, serializer.validated_data["note"])


class OpsKycDocumentLinkView(APIView):
    permission_classes = [IsOperations]

    @extend_schema(tags=["ops: kyc"], request=None, responses=FileLinkSerializer)
    def post(self, request, pk):
        """Get a short-lived link to any document. Every access is audited."""
        document = generics.get_object_or_404(KycDocument, pk=pk)
        audit(request.user, "kyc.view_document", document, owner=document.user_id)
        return _link_response(request, document)
