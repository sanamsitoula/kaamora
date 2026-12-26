from rest_framework import serializers

from .models import Payment, Payout


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            "id",
            "booking",
            "shift",
            "kind",
            "method",
            "amount_paisa",
            "reference",
            "note",
            "reverses",
            "created_at",
        ]
        read_only_fields = fields


class RecordPaymentSerializer(serializers.Serializer):
    booking = serializers.IntegerField(required=False)
    shift = serializers.IntegerField(required=False)
    kind = serializers.ChoiceField(
        choices=[("payment", "Payment"), ("refund", "Refund")], default="payment"
    )
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    method = serializers.ChoiceField(choices=Payment.Method.choices)
    amount_paisa = serializers.IntegerField(min_value=1, max_value=2_000_000_000)
    reference = serializers.CharField(
        max_length=100, help_text="Receipt or transaction number. Must be unique per method."
    )

    def validate(self, attrs):
        if ("booking" in attrs) == ("shift" in attrs):
            raise serializers.ValidationError("Give either a booking or a shift.")
        return attrs


class PayoutSerializer(serializers.ModelSerializer):
    title = serializers.SerializerMethodField()

    class Meta:
        model = Payout
        fields = [
            "id",
            "title",
            "booking",
            "application",
            "amount_paisa",
            "status",
            "method",
            "reference",
            "paid_at",
            "created_at",
        ]
        read_only_fields = fields

    def get_title(self, payout) -> str:
        if payout.booking:
            return payout.booking.service.name
        return payout.application.shift.job.title


class OpsPayoutSerializer(PayoutSerializer):
    student_id = serializers.IntegerField(read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    student_phone = serializers.CharField(source="student.phone", read_only=True)

    class Meta(PayoutSerializer.Meta):
        fields = [*PayoutSerializer.Meta.fields, "student_id", "student_name", "student_phone"]
        read_only_fields = fields


class PayPayoutSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=Payment.Method.choices)
    reference = serializers.CharField(max_length=100)


class ReverseSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=300, help_text="Why the entry was wrong.")


class ReconciliationExceptionSerializer(serializers.Serializer):
    subject = serializers.ChoiceField(choices=["booking", "shift"])
    id = serializers.IntegerField()
    problem = serializers.CharField()


class ReconciliationSerializer(serializers.Serializer):
    billed_paisa = serializers.IntegerField()
    received_paisa = serializers.IntegerField(help_text="Net of refunds and reversals.")
    receivable_paisa = serializers.IntegerField(help_text="Billed but not received.")
    refunds_owed_paisa = serializers.IntegerField(help_text="Received above the final bill.")
    prepaid_paisa = serializers.IntegerField(help_text="Received for work not finished yet.")
    commission_paisa = serializers.IntegerField()
    payouts_paid_paisa = serializers.IntegerField()
    payouts_pending_paisa = serializers.IntegerField()
    cash_held_paisa = serializers.IntegerField()
    is_balanced = serializers.BooleanField()
    exceptions = ReconciliationExceptionSerializer(many=True)
