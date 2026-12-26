import { useMemo, useState } from "react";

import type { OpsPayout, PayoutStatus } from "../../api/types";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { SubjectLink } from "../../components/SubjectLink";
import { UrlFilter, useUrlFilter } from "../../components/UrlFilter";
import { formatPaisa } from "../../lib/money";
import { optionsFor, PAYMENT_METHODS, PAYOUT_STATUS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";
import { PayPayoutDialog } from "./PayPayoutDialog";

const STATUSES = Object.keys(PAYOUT_STATUS) as PayoutStatus[];

const makeColumns = (onPay: (payout: OpsPayout) => void): Columns<OpsPayout> => [
  { id: "earned", header: "Earned", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span> },
  {
    id: "student",
    header: "Student",
    cell: ({ row: { original } }) => (
      <>
        <strong>{original.student_name}</strong>
        <br />
        {original.student_phone}
      </>
    ),
  },
  {
    id: "work",
    header: "Work",
    cell: ({ row: { original } }) => (
      <>
        {original.title}
        <br />
        {original.booking === null ? "Shift work" : <SubjectLink booking={original.booking} shift={null} />}
      </>
    ),
  },
  { id: "amount", header: "Amount", cell: ({ row }) => <strong>{formatPaisa(row.original.amount_paisa)}</strong> },
  { id: "status", header: "Status", cell: ({ row }) => <StatusBadge {...PAYOUT_STATUS[row.original.status]} /> },
  {
    id: "paid",
    header: "Payment",
    cell: ({ row: { original } }) =>
      original.status === "pending" ? (
        <Button size="small" aria-label={`Pay ${original.student_name} ${formatPaisa(original.amount_paisa)}`} onClick={() => onPay(original)}>
          Mark as paid
        </Button>
      ) : (
        original.paid_at &&
        `${formatDateTime(original.paid_at)}, ${original.method ? PAYMENT_METHODS[original.method] : ""} ${original.reference}`
      ),
  },
];

export function PayoutsPage() {
  const status = useUrlFilter("status", STATUSES);
  const [paying, setPaying] = useState<OpsPayout | null>(null);
  const columns = useMemo(() => makeColumns(setPaying), []);
  return (
    <Page title="Payouts" intro="What students have earned. Pay outside this app, then record it here.">
      <UrlFilter name="status" label="Status" anyLabel="Every status" options={optionsFor(PAYOUT_STATUS)} />
      <PagedList path="/ops/payouts/" label="Payouts" query={status ? { status } : {}} empty="No payouts match.">
        {(rows) => <DataTable caption="Payouts" columns={columns} rows={rows} />}
      </PagedList>
      {paying && <PayPayoutDialog payout={paying} onClose={() => setPaying(null)} />}
    </Page>
  );
}
