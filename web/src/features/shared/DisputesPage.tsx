import type { Dispute } from "../../api/types";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { formatDateTime } from "../../lib/time";

function DisputeRow({ dispute }: { dispute: Dispute }) {
  const isOpen = dispute.status === "open";
  return (
    <li className="grid gap-2 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">
          {dispute.booking === null ? `Shift ${dispute.shift ?? ""}` : `Booking ${dispute.booking}`}
        </h2>
        <StatusBadge label={isOpen ? "Being looked into" : "Settled"} tone={isOpen ? "waiting" : "good"} />
      </div>
      <p className="text-sm text-ink-muted">Sent {formatDateTime(dispute.created_at)}</p>
      <p className="whitespace-pre-line">{dispute.reason}</p>
      {dispute.resolution && (
        <p className="whitespace-pre-line">
          <strong>Outcome:</strong> {dispute.resolution}
        </p>
      )}
    </li>
  );
}

export function DisputesPage() {
  return (
    <Page title="Disputes" intro="Problems you reported about a booking or shift.">
      <PagedList
        path="/disputes/"
        label="Disputes"
        empty={
          <Empty title="You have not reported a problem">
            Open the booking or shift and choose “Report a problem” if something goes wrong.
          </Empty>
        }
      >
        {(disputes) => (
          <ul className="divide-y divide-line border-y border-line">
            {disputes.map((dispute) => (
              <DisputeRow key={dispute.id} dispute={dispute} />
            ))}
          </ul>
        )}
      </PagedList>
    </Page>
  );
}
