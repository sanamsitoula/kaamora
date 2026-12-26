import { useState } from "react";

import { useApiMutation } from "../../api/hooks";
import { request } from "../../api/request";
import type { KycDocument, OpsKyc } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { DocumentLink } from "../../components/DocumentLink";
import { Facts } from "../../components/layout";
import { StatusBadge } from "../../components/StatusBadge";
import { DOC_TYPES, VERIFICATION_STATUS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";

const REJECT_NOTE = {
  label: "Reason",
  hint: "The applicant sees this. Say what to fix.",
  field: "note",
  maxLength: 300,
  required: true,
};

function Documents({ items }: { items: readonly KycDocument[] }) {
  if (items.length === 0) return <p>No documents were uploaded.</p>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-1">
          <span>{DOC_TYPES[item.doc_type]}</span>
          <DocumentLink
            name={DOC_TYPES[item.doc_type]}
            getLink={() => request("post", "/ops/kyc/documents/{id}/link/", { path: { id: item.id } })}
          />
        </li>
      ))}
    </ul>
  );
}

export function KycReviewDialog({ submission, onClose }: { submission: OpsKyc; onClose: () => void }) {
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const approve = useApiMutation("post", "/ops/kyc/{user_id}/approve/");
  const reject = useApiMutation("post", "/ops/kyc/{user_id}/reject/");
  const path = { user_id: submission.user_id };
  const { status } = submission;
  const canReject = status === "pending" || status === "approved";
  const dismiss = () => setDecision(null);

  return (
    <Dialog title={submission.full_name || submission.phone} onClose={onClose}>
      <div className="grid gap-4">
        <div>
          <StatusBadge {...VERIFICATION_STATUS[status]} />
        </div>
        {submission.note && <Alert tone="warning">Last note: {submission.note}</Alert>}
        <Facts
          items={[
            ["Mobile number", submission.phone],
            ["Date of birth", submission.date_of_birth],
            ["Age", submission.age],
            ["College", submission.college],
            ["Business name", submission.business_name],
            ["Registration number", submission.registration_number],
            ["Sent", submission.submitted_at && formatDateTime(submission.submitted_at)],
            ["Reviewed", submission.reviewed_at && formatDateTime(submission.reviewed_at)],
          ]}
        />
        <Documents items={submission.documents} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {canReject && (
            <Button variant="danger" onClick={() => setDecision("reject")}>
              {status === "approved" ? "Withdraw approval" : "Reject"}
            </Button>
          )}
          {status === "pending" && <Button onClick={() => setDecision("approve")}>Approve</Button>}
        </div>
      </div>
      {decision === "approve" && (
        <ActionDialog
          title="Approve this account?"
          confirmLabel="Approve account"
          busyLabel="Approving…"
          action={approve}
          onConfirm={() => approve.mutate({ path }, { onSuccess: onClose })}
          onClose={dismiss}
        >
          <p>Check that the name, date of birth or registration number match the documents.</p>
        </ActionDialog>
      )}
      {decision === "reject" && (
        <ActionDialog
          title="Reject this account?"
          confirmLabel="Reject account"
          busyLabel="Rejecting…"
          isDanger
          note={REJECT_NOTE}
          action={reject}
          onConfirm={(note) => reject.mutate({ path, body: { note } }, { onSuccess: onClose })}
          onClose={dismiss}
        />
      )}
    </Dialog>
  );
}
