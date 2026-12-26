import { useState } from "react";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Applicant, BusinessShift } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { Facts } from "../../components/layout";
import { Empty, QueryView } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { formatPaisa } from "../../lib/money";
import { APPLICATION_STATUS, SHIFT_STATUS } from "../../lib/status";
import { formatDateTime, formatDuration, formatRange } from "../../lib/time";
import { isPast, useNow } from "../../lib/useNow";
import { RecordPaymentDialog } from "../payments/RecordPaymentDialog";
import { AttendanceDialog } from "./AttendanceDialog";

const CORRECTABLE = new Set<Applicant["status"]>(["approved", "completed", "no_show", "cancelled"]);

const money = (paisa: number | null) => (paisa === null ? null : formatPaisa(paisa));

function attendance({ checked_in_at, checked_out_at, paid_minutes }: Applicant): string {
  return [
    checked_in_at && `In ${formatDateTime(checked_in_at)}`,
    checked_out_at && `Out ${formatDateTime(checked_out_at)}`,
    paid_minutes !== null && `Paid time ${formatDuration(paid_minutes)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Applicants({ shift, canCorrect }: { shift: BusinessShift; canCorrect: boolean }) {
  const query = useApi("/ops/shifts/{id}/applications/", { path: { id: shift.id } });
  const [correcting, setCorrecting] = useState<Applicant | null>(null);
  return (
    <QueryView query={query}>
      {(applicants) =>
        applicants.length === 0 ? (
          <Empty title="Nobody has applied." />
        ) : (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {applicants.map((applicant) => (
                <li key={applicant.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-semibold">{applicant.full_name}</p>
                    <p className="text-sm text-ink-muted">{attendance(applicant) || applicant.college}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge {...APPLICATION_STATUS[applicant.status]} />
                    {canCorrect && CORRECTABLE.has(applicant.status) && (
                      <Button
                        size="small"
                        variant="secondary"
                        aria-label={`Correct time for ${applicant.full_name}`}
                        onClick={() => setCorrecting(applicant)}
                      >
                        Correct time
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {correcting && <AttendanceDialog applicant={correcting} onClose={() => setCorrecting(null)} />}
          </>
        )
      }
    </QueryView>
  );
}

function EndShiftDialog({
  shift,
  kind,
  onClose,
}: {
  shift: BusinessShift;
  kind: "close" | "cancel";
  onClose: () => void;
}) {
  const settle = useApiMutation("post", "/ops/shifts/{id}/close/");
  const cancel = useApiMutation("post", "/ops/shifts/{id}/cancel/");
  const isCancel = kind === "cancel";
  const action = isCancel ? cancel : settle;
  return (
    <ActionDialog
      title={isCancel ? `Cancel shift ${shift.id}?` : `Close shift ${shift.id}?`}
      confirmLabel={isCancel ? "Cancel shift" : "Close shift"}
      busyLabel={isCancel ? "Cancelling…" : "Closing…"}
      isDanger={isCancel}
      action={action}
      onConfirm={() => action.mutate({ path: { id: shift.id } }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>
        {isCancel
          ? "Everyone who applied is told. This cannot be undone."
          : "This settles attendance, creates the payouts and bills the business. You can still correct a student's time afterwards."}
      </p>
    </ActionDialog>
  );
}

export function ShiftDialog({ shift, onClose }: { shift: BusinessShift; onClose: () => void }) {
  const now = useNow();
  const [open, setOpen] = useState<"close" | "cancel" | "payment" | null>(null);
  const dismiss = () => setOpen(null);
  const isOpen = shift.status === "open";
  const hasStarted = isPast(shift.starts_at, now);

  return (
    <Dialog title={`Shift ${shift.id}: ${shift.job_title}`} onClose={onClose}>
      <div className="grid gap-4">
        <div>
          <StatusBadge {...SHIFT_STATUS[shift.status]} />
        </div>
        <Facts
          items={[
            ["When (Nepal time)", formatRange(shift.starts_at, shift.ends_at)],
            ["Where", [shift.address, shift.zone_name].filter(Boolean).join(", ")],
            ["Business", shift.business_name],
            ["Pay an hour", formatPaisa(shift.hourly_pay_paisa)],
            ["Student pay", money(shift.wages_paisa)],
            ["Commission", money(shift.commission_paisa)],
            ["Total due", money(shift.total_due_paisa)],
            ["Received so far", money(shift.paid_paisa)],
          ]}
        />
        <Applicants shift={shift} canCorrect={hasStarted && shift.status !== "cancelled"} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Back to shifts
          </Button>
          {shift.status === "closed" && (
            <Button variant="secondary" onClick={() => setOpen("payment")}>
              Record payment or refund
            </Button>
          )}
          {isOpen && !hasStarted && (
            <Button variant="danger" onClick={() => setOpen("cancel")}>
              Cancel shift
            </Button>
          )}
          {isOpen && isPast(shift.ends_at, now) && (
            <Button onClick={() => setOpen("close")}>Close shift</Button>
          )}
        </div>
      </div>
      {(open === "close" || open === "cancel") && (
        <EndShiftDialog shift={shift} kind={open} onClose={dismiss} />
      )}
      {open === "payment" && (
        <RecordPaymentDialog subject={{ type: "shift", id: shift.id }} onClose={dismiss} />
      )}
    </Dialog>
  );
}
