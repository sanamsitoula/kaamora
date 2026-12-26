import { useState } from "react";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Applicant, BusinessShift } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { ErrorAlert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Empty, QueryView } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { APPLICATION_STATUS } from "../../lib/status";
import { formatDateTime, formatDuration } from "../../lib/time";
import { isPast, useNow } from "../../lib/useNow";

function attendance({ checked_in_at, checked_out_at, paid_minutes }: Applicant): string {
  return [
    checked_in_at && `In ${formatDateTime(checked_in_at)}`,
    checked_out_at && `Out ${formatDateTime(checked_out_at)}`,
    paid_minutes !== null && `Paid time ${formatDuration(paid_minutes)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

type Decision = "reject" | "no-show";

function DecisionDialog({
  applicant,
  decision,
  onClose,
}: {
  applicant: Applicant;
  decision: Decision;
  onClose: () => void;
}) {
  const reject = useApiMutation("post", "/business/applications/{id}/reject/");
  const noShow = useApiMutation("post", "/business/applications/{id}/no-show/");
  const isReject = decision === "reject";
  const action = isReject ? reject : noShow;
  return (
    <ActionDialog
      title={isReject ? `Turn down ${applicant.full_name}?` : `${applicant.full_name} did not come?`}
      confirmLabel={isReject ? "Turn down" : "Mark no-show"}
      busyLabel="Saving…"
      isDanger
      action={action}
      onConfirm={() => action.mutate({ path: { id: applicant.id } }, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>The student is told straight away. This cannot be undone.</p>
    </ActionDialog>
  );
}

function ApplicantRow({ applicant, shift }: { applicant: Applicant; shift: BusinessShift }) {
  const now = useNow();
  const approve = useApiMutation("post", "/business/applications/{id}/approve/");
  const [decision, setDecision] = useState<Decision | null>(null);
  const isShiftOpen = shift.status === "open";
  const canMarkNoShow =
    applicant.status === "approved" && !applicant.checked_in_at && isPast(shift.starts_at, now);
  const times = attendance(applicant);

  return (
    <li className="grid gap-2 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-bold">{applicant.full_name}</h3>
          <p className="text-ink-muted">
            {applicant.college}
            {applicant.phone && (
              <>
                {" · "}
                <a href={`tel:${applicant.phone}`} className="underline underline-offset-4">
                  {applicant.phone}
                </a>
              </>
            )}
          </p>
          {times && <p className="text-sm text-ink-muted">{times}</p>}
        </div>
        <StatusBadge {...APPLICATION_STATUS[applicant.status]} />
      </div>
      {isShiftOpen && (
        <div className="flex flex-wrap gap-3">
          {applicant.status === "applied" && (
            <>
              <Button
                aria-label={approve.isPending ? undefined : `Approve ${applicant.full_name}`}
                busyLabel={approve.isPending && "Approving…"}
                onClick={() => approve.mutate({ path: { id: applicant.id } })}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                aria-label={`Turn down ${applicant.full_name}`}
                onClick={() => setDecision("reject")}
              >
                Turn down
              </Button>
            </>
          )}
          {canMarkNoShow && (
            <Button
              variant="secondary"
              aria-label={`Mark ${applicant.full_name} as a no-show`}
              onClick={() => setDecision("no-show")}
            >
              Did not come
            </Button>
          )}
        </div>
      )}
      <ErrorAlert error={approve.error} />
      {decision && (
        <DecisionDialog applicant={applicant} decision={decision} onClose={() => setDecision(null)} />
      )}
    </li>
  );
}

export function Applicants({ shift }: { shift: BusinessShift }) {
  const query = useApi("/business/shifts/{id}/applications/", { path: { id: shift.id } });
  return (
    <QueryView query={query}>
      {(applicants) =>
        applicants.length === 0 ? (
          <Empty title="Nobody has applied yet." />
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {applicants.map((applicant) => (
              <ApplicantRow key={applicant.id} applicant={applicant} shift={shift} />
            ))}
          </ul>
        )
      }
    </QueryView>
  );
}
