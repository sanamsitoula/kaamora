import { useMemo } from "react";

import type { BusinessShift, ShiftStatus } from "../../api/types";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { UrlFilter, useUrlFilter } from "../../components/UrlFilter";
import { useOpenRow } from "../../components/useOpenRow";
import { formatPaisa } from "../../lib/money";
import { optionsFor, SHIFT_STATUS } from "../../lib/status";
import { formatRange } from "../../lib/time";
import { ShiftDialog } from "./ShiftDialog";

const STATUSES = Object.keys(SHIFT_STATUS) as ShiftStatus[];

const makeColumns = (onOpen: (id: number) => void): Columns<BusinessShift> => [
  { id: "id", header: "Shift", cell: ({ row }) => <strong>{row.original.id}</strong> },
  { id: "when", header: "When", cell: ({ row }) => <p className="min-w-44">{formatRange(row.original.starts_at, row.original.ends_at)}</p> },
  { id: "status", header: "Status", cell: ({ row }) => <StatusBadge {...SHIFT_STATUS[row.original.status]} /> },
  { id: "job", header: "Job", cell: ({ row }) => row.original.job_title },
  { id: "business", header: "Business", cell: ({ row }) => row.original.business_name },
  { id: "zone", header: "Area", cell: ({ row }) => row.original.zone_name },
  { id: "places", header: "Filled", cell: ({ row }) => `${row.original.approved_count} of ${row.original.headcount}` },
  { id: "pay", header: "Pay an hour", cell: ({ row }) => formatPaisa(row.original.hourly_pay_paisa) },
  { id: "due", header: "Due", cell: ({ row }) => row.original.total_due_paisa !== null && formatPaisa(row.original.total_due_paisa) },
  { id: "paid", header: "Received", cell: ({ row }) => formatPaisa(row.original.paid_paisa) },
  {
    id: "open",
    header: "Manage",
    cell: ({ row }) => (
      <Button size="small" variant="secondary" aria-label={`Manage shift ${row.original.id}`} onClick={() => onOpen(row.original.id)}>
        Manage
      </Button>
    ),
  },
];

export function ShiftsPage() {
  const status = useUrlFilter("status", STATUSES);
  const [openId, open, close] = useOpenRow<number>();
  const columns = useMemo(() => makeColumns(open), [open]);
  return (
    <Page title="Shifts">
      <UrlFilter name="status" label="Status" anyLabel="Every status" options={optionsFor(SHIFT_STATUS)} />
      <PagedList path="/ops/shifts/" label="Shifts" query={status ? { status } : {}} empty="No shifts match.">
        {(rows) => {
          // Looked up in the live list, so the dialog follows every change.
          const selected = rows.find((row) => row.id === openId);
          return (
            <>
              <DataTable caption="Shifts" columns={columns} rows={rows} />
              {selected && <ShiftDialog shift={selected} onClose={close} />}
            </>
          );
        }}
      </PagedList>
    </Page>
  );
}
