import { useState } from "react";

import { useApiMutation } from "../../api/hooks";
import type { Application } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { ErrorAlert } from "../../components/Alert";
import { Button, LinkButton } from "../../components/Button";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { APPLICATION_STATUS, type StatusLabel } from "../../lib/status";
import { formatDateTime, formatDuration } from "../../lib/time";
import { DisputeDialog } from "../shared/DisputeDialog";
import { ShiftTicket } from "../shared/ShiftTicket";

const DISPUTABLE = new Set<Application["status"]>(["approved", "completed", "no_show"]);
const ACTIVE = new Set<Application["status"]>(["applied", "approved"]);

function applicationStatus({ status, checked_in_at, checked_out_at }: Application): StatusLabel {
  if (status !== "approved" || !checked_in_at) return APPLICATION_STATUS[status];
  return checked_out_at
    ? { label: "Waiting for the business to close the shift", tone: "waiting" }
    : { label: "In progress", tone: "active" };
}

function Attendance({ application }: { application: Application }) {
  const parts = [
    application.checked_in_at && `Checked in ${formatDateTime(application.checked_in_at)}.`,
    application.checked_out_at && `Checked out ${formatDateTime(application.checked_out_at)}.`,
    application.paid_minutes !== null && `Paid time: ${formatDuration(application.paid_minutes)}.`,
  ].filter(Boolean);
  return parts.length > 0 ? <p className="text-sm text-ink-muted">{parts.join(" ")}</p> : null;
}

function ConfirmDialog({
  application,
  kind,
  onClose,
}: {
  application: Application;
  kind: "withdraw" | "check-out";
  onClose: () => void;
}) {
  const withdraw = useApiMutation("post", "/applications/{id}/withdraw/");
  const checkOut = useApiMutation("post", "/applications/{id}/check-out/");
  const isWithdraw = kind === "withdraw";
  const action = isWithdraw ? withdraw : checkOut;
  return (
    <ActionDialog
      title={isWithdraw ? "Withdraw from this shift?" : "Finished this shift?"}
      confirmLabel={isWithdraw ? "Withdraw" : "Check out"}
      busyLabel={isWithdraw ? "Withdrawing…" : "Checking out…"}
      isDanger={isWithdraw}
      action={action}
      onConfirm={() => action.mutate({ path: { id: application.id } }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>
        {isWithdraw
          ? "Your place opens up for someone else. You can apply again while the shift is open."
          : "You cannot check in again after this."}
      </p>
    </ActionDialog>
  );
}

function ApplicationRow({ application }: { application: Application }) {
  const [open, setOpen] = useState<"withdraw" | "check-out" | "dispute" | null>(null);
  const checkIn = useApiMutation("post", "/applications/{id}/check-in/");
  const { status, shift, checked_in_at, checked_out_at } = application;
  const isShiftOpen = shift.status === "open";
  const close = () => setOpen(null);

  return (
    <li className="grid gap-2">
      <ShiftTicket
        shift={shift}
        status={applicationStatus(application)}
        isUpcoming={ACTIVE.has(status) && isShiftOpen}
      />
      <Attendance application={application} />
      <div className="flex flex-wrap gap-3">
        {status === "approved" && isShiftOpen && !checked_in_at && (
          <Button
            busyLabel={checkIn.isPending && "Checking in…"}
            onClick={() => checkIn.mutate({ path: { id: application.id } })}
          >
            Check in
          </Button>
        )}
        {status === "approved" && isShiftOpen && checked_in_at && !checked_out_at && (
          <Button onClick={() => setOpen("check-out")}>Check out</Button>
        )}
        {ACTIVE.has(status) && isShiftOpen && !checked_in_at && (
          <Button variant="secondary" onClick={() => setOpen("withdraw")}>
            Withdraw
          </Button>
        )}
        {DISPUTABLE.has(status) && (
          <Button variant="quiet" onClick={() => setOpen("dispute")}>
            Report a problem
          </Button>
        )}
      </div>
      <ErrorAlert error={checkIn.error} />
      {open === "dispute" && <DisputeDialog subject={{ shift: shift.id }} onClose={close} />}
      {(open === "withdraw" || open === "check-out") && (
        <ConfirmDialog application={application} kind={open} onClose={close} />
      )}
    </li>
  );
}

export function ApplicationsPage() {
  return (
    <Page title="My applications" intro="Shifts you applied for, and your confirmed places.">
      <PagedList
        path="/applications/"
        label="Applications"
        empty={
          <Empty title="No applications yet">
            <LinkButton to="/student/shifts" variant="quiet">
              Find a shift
            </LinkButton>
          </Empty>
        }
      >
        {(applications) => (
          <ul className="grid gap-6">
            {applications.map((application) => (
              <ApplicationRow key={application.id} application={application} />
            ))}
          </ul>
        )}
      </PagedList>
    </Page>
  );
}
