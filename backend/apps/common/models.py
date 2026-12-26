from django.conf import settings
from django.db import models


class PlatformConfig(models.Model):
    """Singleton row with values operations may change without a deploy."""

    # Placeholder until a lawyer confirms the figure (blueprint section 11).
    min_hourly_wage_paisa = models.PositiveIntegerField(default=10_100)
    commission_bps = models.PositiveIntegerField(default=1_500)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(pk=1), name="platform_config_singleton"),
            models.CheckConstraint(
                condition=models.Q(commission_bps__lte=5_000), name="commission_at_most_half"
            ),
        ]

    def __str__(self):
        return "Platform configuration"

    @classmethod
    def load(cls):
        config, _ = cls.objects.get_or_create(pk=1)
        return config


class AuditLog(models.Model):
    """Append-only record of privileged and money-related actions."""

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )
    action = models.CharField(max_length=60)
    target_type = models.CharField(max_length=60)
    target_id = models.CharField(max_length=40)
    data = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["target_type", "target_id"])]

    def __str__(self):
        return f"{self.action} {self.target_type}#{self.target_id}"


def audit(actor, action, target, **data):
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        target_type=target._meta.model_name,
        target_id=str(target.pk),
        data=data,
    )
