import { useState } from "react";
import { useNavigate } from "react-router";

import { useApiMutation } from "../../api/hooks";
import type { Booking } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { ErrorAlert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { DisputeDialog } from "./DisputeDialog";
import { ReviewDialog } from "./ReviewDialog";

type OpenDialog = "decline" | "check-out" | "review" | "dispute" | null;

function DeclineDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const decline = useApiMutation("post", "/bookings/{id}/decline/");
  const navigate = useNavigate();
  return (
    <ActionDialog
      title="Decline this gig?"
      confirmLabel="Decline gig"
      busyLabel="Declining…"
      isDanger
      note={{ label: "Reason", field: "note", maxLength: 300 }}
      action={decline}
      onConfirm={(note) =>
        decline.mutate(
          { path: { id: booking.id }, body: { note } },
          { onSuccess: () => void navigate("/student", { replace: true }) },
        )
      }
      onClose={onClose}
    >
      <p>It will be offered to another student.</p>
    </ActionDialog>
  );
}

function CheckOutDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const checkOut = useApiMutation("post", "/bookings/{id}/check-out/");
  return (
    <ActionDialog
      title="Finished the work?"
      confirmLabel="Check out"
      busyLabel="Checking out…"
      action={checkOut}
      onConfirm={() => checkOut.mutate({ path: { id: booking.id } }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>Checking out marks the booking as completed for the customer.</p>
    </ActionDialog>
  );
}

export function StudentActions({ booking }: { booking: Booking }) {
  const [open, setOpen] = useState<OpenDialog>(null);
  const accept = useApiMutation("post", "/bookings/{id}/accept/");
  const checkIn = useApiMutation("post", "/bookings/{id}/check-in/");
  const target = { path: { id: booking.id } };
  const close = () => setOpen(null);
  const canReview = booking.status === "completed" && !booking.has_reviewed;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-3">
        {booking.status === "assigned" && (
          <>
            <Button onClick={() => accept.mutate(target)} busyLabel={accept.isPending && "Accepting…"}>
              Accept gig
            </Button>
            <Button variant="danger" onClick={() => setOpen("decline")}>
              Decline
            </Button>
          </>
        )}
        {booking.status === "accepted" && (
          <Button onClick={() => checkIn.mutate(target)} busyLabel={checkIn.isPending && "Checking in…"}>
            Check in
          </Button>
        )}
        {booking.status === "in_progress" && (
          <Button onClick={() => setOpen("check-out")}>Check out</Button>
        )}
        {canReview && <Button onClick={() => setOpen("review")}>Rate this customer</Button>}
        <Button variant="secondary" onClick={() => setOpen("dispute")}>
          Report a problem
        </Button>
      </div>
      <ErrorAlert error={accept.error ?? checkIn.error} />
      {open === "decline" && <DeclineDialog booking={booking} onClose={close} />}
      {open === "check-out" && <CheckOutDialog booking={booking} onClose={close} />}
      {open === "review" && <ReviewDialog bookingId={booking.id} onClose={close} />}
      {open === "dispute" && <DisputeDialog subject={{ booking: booking.id }} onClose={close} />}
    </div>
  );
}
