import type { AuditLog } from "../../api/types";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { formatDateTime } from "../../lib/time";

const asText = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** Shown exactly as recorded, so amounts stay in paisa. */
function Details({ data }: { data: unknown }) {
  if (typeof data !== "object" || data === null) return null;
  return (
    <ul className="max-w-xl">
      {Object.entries(data).map(([key, value]) => (
        <li key={key} className="break-words">
          <span className="text-ink-muted">{key}:</span> {asText(value)}
        </li>
      ))}
    </ul>
  );
}

const COLUMNS: Columns<AuditLog> = [
  { id: "when", header: "When", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span> },
  { id: "who", header: "Who", cell: ({ row }) => row.original.actor_name || "System" },
  { id: "action", header: "Action", cell: ({ row }) => <strong>{row.original.action}</strong> },
  { id: "target", header: "Record", cell: ({ row }) => `${row.original.target_type} ${row.original.target_id}` },
  { id: "data", header: "Details as recorded", cell: ({ row }) => <Details data={row.original.data} /> },
];

export function AuditPage() {
  return (
    <Page title="Audit log" intro="Privileged and money-related actions, newest first. Amounts are in paisa.">
      <PagedList path="/ops/audit-log/" label="Audit log" empty="Nothing has been recorded yet.">
        {(rows) => <DataTable caption="Audit log" columns={COLUMNS} rows={rows} />}
      </PagedList>
    </Page>
  );
}
