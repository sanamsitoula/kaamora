import { useMemo } from "react";

import { useApi } from "../../api/hooks";
import type { OpsKyc, VerificationStatus } from "../../api/types";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { Empty, QueryView } from "../../components/states";
import { UrlFilter, useUrlFilter } from "../../components/UrlFilter";
import { useOpenRow } from "../../components/useOpenRow";
import { optionsFor, VERIFICATION_STATUS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";
import { KycReviewDialog } from "./KycReviewDialog";

type Row = OpsKyc & { id: number };

const { pending, ...OTHERS } = VERIFICATION_STATUS;
const STATUSES = Object.keys(OTHERS) as VerificationStatus[];

const makeColumns = (onReview: (submission: OpsKyc) => void): Columns<Row> => [
  { id: "sent", header: "Sent", cell: ({ row }) => row.original.submitted_at && <span className="whitespace-nowrap">{formatDateTime(row.original.submitted_at)}</span> },
  {
    id: "person",
    header: "Person",
    cell: ({ row: { original } }) => (
      <>
        <strong>{original.full_name || "No name yet"}</strong>
        <br />
        {original.phone}
      </>
    ),
  },
  { id: "role", header: "Type", cell: ({ row }) => (row.original.role === "business" ? "Business" : "Student") },
  { id: "place", header: "College or business", cell: ({ row }) => row.original.business_name || row.original.college },
  { id: "documents", header: "Documents", cell: ({ row }) => row.original.documents.length },
  {
    id: "review",
    header: "Review",
    cell: ({ row }) => (
      <Button size="small" variant="secondary" aria-label={`Review ${row.original.full_name || row.original.phone}`} onClick={() => onReview(row.original)}>
        Review
      </Button>
    ),
  },
];

export function KycPage() {
  const status = useUrlFilter("status", STATUSES) ?? "pending";
  const query = useApi("/ops/kyc/", { query: { status } });
  const [reviewing, review, close] = useOpenRow<OpsKyc>();
  const columns = useMemo(() => makeColumns(review), [review]);
  // If a colleague decided first, it leaves this list; keep it open so the message can be read.
  const selected = query.data?.find((item) => item.user_id === reviewing?.user_id) ?? reviewing;

  return (
    <Page title="Verification" intro="The oldest 100 submissions for the chosen status.">
      <UrlFilter name="status" label="Show" anyLabel={pending.label} options={optionsFor(OTHERS)} />
      <QueryView query={query}>
        {(items) =>
          items.length === 0 ? (
            <Empty title="No submissions with this status." />
          ) : (
            <DataTable
              caption="Verification submissions"
              columns={columns}
              rows={items.map((item) => ({ ...item, id: item.user_id }))}
            />
          )
        }
      </QueryView>
      {selected && <KycReviewDialog submission={selected} onClose={close} />}
    </Page>
  );
}
