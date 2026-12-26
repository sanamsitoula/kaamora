import { useState } from "react";

import { useApiMutation } from "../../api/hooks";
import type { Booking } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { isPast, useNow } from "../../lib/useNow";
import { RecordPaymentDialog } from "../payments/RecordPaymentDialog";
import { SettleDialog } from "./SettleDialog";

type Action = "unassign" | "complete" | "cancel";
type OpenDialog = Action | "settle" | "payment" | null;

const WORDS: Record<Action, { title: string; confirm: string; busy: string; body: string }> = {
  unassign: {
    title: "Take the student off this booking?",
    confirm: "Unassign student",
    busy: "Saving…",
    body: "The booking goes back to finding a student.",
  },
  complete: {
    title: "Complete at the agreed price?",
    confirm: "Complete booking",
    busy: "Completing…",
    body: "This creates the student's full payout. If only part of the work was done, settle the booking instead.",
  },
  cancel: {
    title: "Cancel this booking?",
    confirm: "Cancel booking",
    busy: "Cancelling…",
    body: "The customer and student are told. This cannot be undone.",
  },
};

const NOTE = { label: "Note", field: "note", maxLength: 300 };

function StatusDialog({ booking, kind, onClose }: { booking: Booking; kind: Action; onClose: () => void }) {
  const unassign = useApiMutation("post", "/ops/bookings/{id}/unassign/");
  const complete = useApiMutation("post", "/ops/bookings/{id}/complete/");
  const cancel = useApiMutation("post", "/ops/bookings/{id}/cancel/");
  const path = { id: booking.id };
  const done = { onSuccess: onClose };
  const words = WORDS[kind];

  const run = (note: string) => {
    if (kind === "complete") complete.mutate({ path }, done);
    else (kind === "cancel" ? cancel : unassign).mutate({ path, body: { note } }, done);
  };
  return (
    <ActionDialog
      title={words.title}
      confirmLabel={words.confirm}
      busyLabel={words.busy}
      isDanger={kind !== "complete"}
      {...(kind === "complete" ? {} : { note: NOTE })}
      action={{ unassign, complete, cancel }[kind]}
      onConfirm={run}
      onClose={onClose}
    >
      <p>{words.body}</p>
    </ActionDialog>
  );
}

/** Which steps make sense now. The API has the final say on each. */
function allowedActions({ status, starts_at }: Booking, now: number) {
  const hasStarted = isPast(starts_at, now);
  return {
    complete: status === "in_progress",
    settle: status === "in_progress" || status === "completed" || (status === "accepted" && hasStarted),
    unassign: status === "assigned" || status === "accepted",
    cancel: status === "requested" || status === "assigned" || status === "accepted",
  };
}

export function BookingActions({ booking }: { booking: Booking }) {
  const [open, setOpen] = useState<OpenDialog>(null);
  const can = allowedActions(booking, useNow());
  const close = () => setOpen(null);

  return (
    <div className="flex flex-wrap gap-3">
      {can.complete && <Button onClick={() => setOpen("complete")}>Complete</Button>}
      {can.settle && (
        <Button variant="secondary" onClick={() => setOpen("settle")}>
          Settle at another amount
        </Button>
      )}
      <Button variant="secondary" onClick={() => setOpen("payment")}>
        Record payment or refund
      </Button>
      {can.unassign && (
        <Button variant="secondary" onClick={() => setOpen("unassign")}>
          Unassign student
        </Button>
      )}
      {can.cancel && (
        <Button variant="danger" onClick={() => setOpen("cancel")}>
          Cancel booking
        </Button>
      )}
      {open === "settle" && <SettleDialog booking={booking} onClose={close} />}
      {open === "payment" && (
        <RecordPaymentDialog subject={{ type: "booking", id: booking.id }} onClose={close} />
      )}
      {(open === "unassign" || open === "complete" || open === "cancel") && (
        <StatusDialog booking={booking} kind={open} onClose={close} />
      )}
    </div>
  );
}
