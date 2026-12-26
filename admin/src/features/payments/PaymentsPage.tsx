import { useMemo, useState } from "react";

import { useApiMutation } from "../../api/hooks";
import type { Payment } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { SubjectLink } from "../../components/SubjectLink";
import { formatPaisa } from "../../lib/money";
import { PAYMENT_KIND, PAYMENT_METHODS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";
import { RecordPaymentDialog } from "./RecordPaymentDialog";

type Row = Payment & { isReversed: boolean };

/** Only knows about reversals on this page; the API refuses a second one anyway. */
function withReversals(payments: Payment[]): Row[] {
  const reversed = new Set(payments.map((payment) => payment.reverses));
  return payments.map((payment) => ({ ...payment, isReversed: reversed.has(payment.id) }));
}

const makeColumns = (onReverse: (payment: Payment) => void): Columns<Row> => [
  { id: "id", header: "Entry", cell: ({ row }) => row.original.id },
  { id: "when", header: "Recorded", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span> },
  { id: "subject", header: "For", cell: ({ row }) => <SubjectLink {...row.original} /> },
  { id: "kind", header: "Kind", cell: ({ row }) => <StatusBadge {...PAYMENT_KIND[row.original.kind]} /> },
  { id: "amount", header: "Amount", cell: ({ row }) => <strong>{formatPaisa(row.original.amount_paisa)}</strong> },
  { id: "method", header: "Method", cell: ({ row }) => PAYMENT_METHODS[row.original.method] },
  { id: "reference", header: "Reference", cell: ({ row }) => row.original.reference },
  {
    id: "note",
    header: "Note",
    cell: ({ row: { original } }) => (
      <>
        {original.reverses !== null && `Reverses entry ${original.reverses}. `}
        {original.note}
      </>
    ),
  },
  {
    id: "reverse",
    header: "Correct",
    cell: ({ row }) =>
      row.original.isReversed ? "Reversed" : row.original.kind !== "reversal" && (
        <Button size="small" variant="danger" aria-label={`Reverse entry ${row.original.id}`} onClick={() => onReverse(row.original)}>
          Reverse
        </Button>
      ),
  },
];

const NOTE = { label: "Reason", field: "note", maxLength: 300, required: true };

function ReverseDialog({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const reverse = useApiMutation("post", "/ops/payments/{id}/reverse/");
  return (
    <ActionDialog
      title={`Reverse entry ${payment.id}?`}
      confirmLabel="Reverse entry"
      busyLabel="Reversing…"
      isDanger
      note={NOTE}
      action={reverse}
      onConfirm={(note) =>
        reverse.mutate({ path: { id: payment.id }, body: { note } }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <p>
        Use this only when this {payment.kind} of {formatPaisa(payment.amount_paisa)} was recorded by mistake.
        {payment.kind === "payment" && " To give money back, record a refund."}
      </p>
    </ActionDialog>
  );
}

export function PaymentsPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [reversing, setReversing] = useState<Payment | null>(null);
  const columns = useMemo(() => makeColumns(setReversing), []);
  return (
    <Page
      title="Payments"
      intro="Money received from customers and businesses, and refunds."
      actions={<Button onClick={() => setIsRecording(true)}>Record payment or refund</Button>}
    >
      <PagedList path="/ops/payments/" label="Payments" empty="No payments recorded yet.">
        {(rows) => <DataTable caption="Payments" columns={columns} rows={withReversals(rows)} />}
      </PagedList>
      {isRecording && <RecordPaymentDialog onClose={() => setIsRecording(false)} />}
      {reversing && <ReverseDialog payment={reversing} onClose={() => setReversing(null)} />}
    </Page>
  );
}
