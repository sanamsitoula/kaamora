import { useMemo, useState } from "react";

import { useApiMutation } from "../../api/hooks";
import type { DisputeStatus, OpsDispute } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { SubjectLink } from "../../components/SubjectLink";
import { UrlFilter, useUrlFilter } from "../../components/UrlFilter";
import { DISPUTE_STATUS, optionsFor } from "../../lib/status";
import { formatDateTime } from "../../lib/time";

const STATUSES = Object.keys(DISPUTE_STATUS) as DisputeStatus[];

const makeColumns = (onResolve: (dispute: OpsDispute) => void): Columns<OpsDispute> => [
  { id: "when", header: "Raised", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span> },
  { id: "subject", header: "About", cell: ({ row }) => <SubjectLink {...row.original} /> },
  {
    id: "who",
    header: "By",
    cell: ({ row: { original } }) => (
      <>
        <strong>{original.raised_by_name}</strong> ({original.raised_by_role})
        <br />
        {original.raised_by_phone}
      </>
    ),
  },
  { id: "reason", header: "Problem", cell: ({ row }) => <p className="max-w-md min-w-48 whitespace-pre-line">{row.original.reason}</p> },
  { id: "status", header: "Status", cell: ({ row }) => <StatusBadge {...DISPUTE_STATUS[row.original.status]} /> },
  {
    id: "outcome",
    header: "Outcome",
    cell: ({ row: { original } }) =>
      original.status === "open" ? (
        <Button size="small" aria-label={`Resolve dispute ${original.id}`} onClick={() => onResolve(original)}>
          Resolve
        </Button>
      ) : (
        <p className="max-w-md min-w-48 whitespace-pre-line">{original.resolution}</p>
      ),
  },
];

const NOTE = {
  label: "Outcome",
  hint: "The person who raised it sees this.",
  field: "resolution",
  maxLength: 2000,
  required: true,
};

function ResolveDialog({ dispute, onClose }: { dispute: OpsDispute; onClose: () => void }) {
  const resolve = useApiMutation("post", "/ops/disputes/{id}/resolve/");
  return (
    <ActionDialog
      title={`Resolve dispute ${dispute.id}`}
      confirmLabel="Resolve dispute"
      busyLabel="Saving…"
      note={NOTE}
      action={resolve}
      onConfirm={(resolution) =>
        resolve.mutate({ path: { id: dispute.id }, body: { resolution } }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <p className="whitespace-pre-line">{dispute.reason}</p>
      <p className="text-ink-muted">
        Resolving releases any payout this dispute was holding. Settle the booking or correct attendance
        first if the amounts should change.
      </p>
    </ActionDialog>
  );
}

export function DisputesPage() {
  const status = useUrlFilter("status", STATUSES);
  const [resolving, setResolving] = useState<OpsDispute | null>(null);
  const columns = useMemo(() => makeColumns(setResolving), []);
  return (
    <Page title="Disputes">
      <UrlFilter name="status" label="Status" anyLabel="Every status" options={optionsFor(DISPUTE_STATUS)} />
      <PagedList path="/ops/disputes/" label="Disputes" query={status ? { status } : {}} empty="No disputes match.">
        {(rows) => <DataTable caption="Disputes" columns={columns} rows={rows} />}
      </PagedList>
      {resolving && <ResolveDialog dispute={resolving} onClose={() => setResolving(null)} />}
    </Page>
  );
}
