import { useState } from "react";

import { useApi, useApiMutation } from "../../api/hooks";
import type { BusinessShift } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { Facts, Page, Section } from "../../components/layout";
import { NotFound } from "../../components/NotFound";
import { QueryView } from "../../components/states";
import { formatPaisa } from "../../lib/money";
import { formatPlace } from "../../lib/place";
import { formatRange } from "../../lib/time";
import { isPast, useNow } from "../../lib/useNow";
import { useIdParam } from "../../routes/useIdParam";
import { DisputeDialog } from "../shared/DisputeDialog";
import { ShiftTicket } from "../shared/ShiftTicket";
import { Applicants } from "./Applicants";

const money = (paisa: number | null) => (paisa === null ? null : formatPaisa(paisa));

function EndShiftDialog({
  shift,
  kind,
  onClose,
}: {
  shift: BusinessShift;
  kind: "close" | "cancel";
  onClose: () => void;
}) {
  const settle = useApiMutation("post", "/business/shifts/{id}/close/");
  const cancel = useApiMutation("post", "/business/shifts/{id}/cancel/");
  const isCancel = kind === "cancel";
  const action = isCancel ? cancel : settle;
  return (
    <ActionDialog
      title={isCancel ? "Cancel this shift?" : "Close and settle this shift?"}
      confirmLabel={isCancel ? "Cancel shift" : "Close shift"}
      busyLabel={isCancel ? "Cancelling…" : "Settling…"}
      isDanger={isCancel}
      action={action}
      onConfirm={() => action.mutate({ path: { id: shift.id } }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>
        {isCancel
          ? "Everyone who applied is told. This cannot be undone."
          : "Pay is worked out from check-in and check-out times. Confirmed students who never checked in are marked as no-shows. This cannot be undone."}
      </p>
    </ActionDialog>
  );
}

function ShiftActions({ shift }: { shift: BusinessShift }) {
  const now = useNow();
  const [open, setOpen] = useState<"close" | "cancel" | "dispute" | null>(null);
  const dismiss = () => setOpen(null);
  const isOpen = shift.status === "open";
  const hasStarted = isPast(shift.starts_at, now);
  const hasEnded = isPast(shift.ends_at, now);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-3">
        {isOpen && hasEnded && <Button onClick={() => setOpen("close")}>Close and settle</Button>}
        {isOpen && !hasStarted && (
          <Button variant="danger" onClick={() => setOpen("cancel")}>
            Cancel shift
          </Button>
        )}
        <Button variant="secondary" onClick={() => setOpen("dispute")}>
          Report a problem
        </Button>
      </div>
      {isOpen && !hasEnded && <p className="text-ink-muted">You can close and settle the shift after it ends.</p>}
      {(open === "close" || open === "cancel") && (
        <EndShiftDialog shift={shift} kind={open} onClose={dismiss} />
      )}
      {open === "dispute" && <DisputeDialog subject={{ shift: shift.id }} onClose={dismiss} />}
    </div>
  );
}

function ShiftDetail({ shift }: { shift: BusinessShift }) {
  return (
    <>
      <ShiftTicket shift={shift} isHeading />
      <ShiftActions shift={shift} />
      {shift.status === "closed" && (
        <Section title="Settlement">
          <Facts
            items={[
              ["Student pay", money(shift.wages_paisa)],
              ["Our fee", money(shift.commission_paisa)],
              ["Total due", money(shift.total_due_paisa)],
              ["Received so far", money(shift.paid_paisa)],
            ]}
          />
        </Section>
      )}
      <Section title="Applicants">
        <Applicants shift={shift} />
      </Section>
      <Section title="Details">
        <Facts
          items={[
            ["When (Nepal time)", formatRange(shift.starts_at, shift.ends_at)],
            ["Where", formatPlace(shift)],
            ["About the work", shift.description],
          ]}
        />
      </Section>
    </>
  );
}

export function ShiftPage() {
  const id = useIdParam();
  const query = useApi("/business/shifts/{id}/", { path: { id: id ?? 0 } }, { enabled: id !== null });
  if (id === null) return <NotFound />;
  return (
    <Page title="Shift" isTitleHidden>
      <QueryView query={query}>{(shift) => <ShiftDetail shift={shift} />}</QueryView>
    </Page>
  );
}
