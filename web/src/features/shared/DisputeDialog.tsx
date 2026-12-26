import { useApiMutation } from "../../api/hooks";
import { ActionDialog } from "../../components/ActionDialog";

export function DisputeDialog({
  subject,
  onClose,
}: {
  subject: { booking: number } | { shift: number };
  onClose: () => void;
}) {
  const raise = useApiMutation("post", "/disputes/");
  return (
    <ActionDialog
      title="Report a problem"
      confirmLabel="Send report"
      busyLabel="Sending…"
      note={{ label: "What went wrong?", field: "reason", maxLength: 2000, required: true }}
      action={raise}
      onConfirm={(reason) => raise.mutate({ body: { ...subject, reason } }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>
        Operations will look into it. Payouts for this work wait until it is settled. You can follow it
        under Disputes.
      </p>
    </ActionDialog>
  );
}
