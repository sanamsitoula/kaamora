import { useState } from "react";

import { useApiMutation } from "../../api/hooks";
import type { Booking } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { isPast, useNow } from "../../lib/useNow";
import { DisputeDialog } from "./DisputeDialog";
import { ReviewDialog } from "./ReviewDialog";

const CANCELLABLE = new Set<Booking["status"]>(["requested", "assigned", "accepted"]);

function CancelDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const cancel = useApiMutation("post", "/bookings/{id}/cancel/");
  return (
    <ActionDialog
      title="Cancel this booking?"
      confirmLabel="Cancel booking"
      busyLabel="Cancelling…"
      dismissLabel="Keep booking"
      isDanger
      note={{ label: "Reason", field: "note", maxLength: 300, hint: "The student will see this." }}
      action={cancel}
      onConfirm={(note) =>
        cancel.mutate({ path: { id: booking.id }, body: { note } }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <p>This cannot be undone. You can make a new booking at any time.</p>
    </ActionDialog>
  );
}

export function CustomerActions({ booking }: { booking: Booking }) {
  const [open, setOpen] = useState<"cancel" | "review" | "dispute" | null>(null);
  const close = () => setOpen(null);
  const hasStarted = isPast(booking.starts_at, useNow());
  // Late requests can still be withdrawn; confirmed work that has started is a dispute.
  const canCancel =
    CANCELLABLE.has(booking.status) && !(booking.status === "accepted" && hasStarted);
  const canReview = booking.status === "completed" && !booking.has_reviewed;

  return (
    <div className="flex flex-wrap gap-3">
      {canReview && <Button onClick={() => setOpen("review")}>Rate this booking</Button>}
      {canCancel && (
        <Button variant="danger" onClick={() => setOpen("cancel")}>
          Cancel booking
        </Button>
      )}
      {booking.status !== "requested" && (
        <Button variant="secondary" onClick={() => setOpen("dispute")}>
          Report a problem
        </Button>
      )}
      {open === "cancel" && <CancelDialog booking={booking} onClose={close} />}
      {open === "review" && <ReviewDialog bookingId={booking.id} onClose={close} />}
      {open === "dispute" && <DisputeDialog subject={{ booking: booking.id }} onClose={close} />}
    </div>
  );
}
