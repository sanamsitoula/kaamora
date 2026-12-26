import { useApi, useApiMutation } from "../../api/hooks";
import { request } from "../../api/request";
import type { DocType, KycDocument, KycStatus } from "../../api/types";
import { useUser } from "../../auth/context";
import { Alert, ErrorAlert } from "../../components/Alert";
import { Button, LinkButton } from "../../components/Button";
import { DocumentLink } from "../../components/DocumentLink";
import { Page, Section } from "../../components/layout";
import { Empty, QueryView } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { DOC_TYPES, VERIFICATION_STATUS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";
import { UploadForm } from "./UploadForm";

const KB = 1024;

const GUIDE: Record<"student" | "business", { types: DocType[]; needed: string }> = {
  student: {
    types: ["citizenship", "student_id", "photo"],
    needed: "your name, date of birth, college, citizenship certificate and student ID card",
  },
  business: {
    types: ["business_registration", "pan", "citizenship"],
    needed: "your name, business name, registration number and business registration document",
  },
};

function DocumentRow({ document, canDelete }: { document: KycDocument; canDelete: boolean }) {
  const remove = useApiMutation("delete", "/kyc/documents/{id}/");
  const name = DOC_TYPES[document.doc_type];
  const path = { id: document.id };
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <div>
        <p className="font-semibold">{name}</p>
        <p className="text-sm text-ink-muted">
          Added {formatDateTime(document.created_at)}, {Math.ceil(document.size / KB)} KB
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DocumentLink name={name} getLink={() => request("post", "/kyc/documents/{id}/link/", { path })} />
        {canDelete && (
          <Button
            variant="quiet"
            aria-label={`Delete ${name}`}
            busyLabel={remove.isPending && "Deleting…"}
            onClick={() => remove.mutate({ path })}
          >
            Delete
          </Button>
        )}
      </div>
      <ErrorAlert error={remove.error} />
    </li>
  );
}

function StatusSummary({ kyc }: { kyc: KycStatus }) {
  return (
    <div className="grid justify-items-start gap-2">
      <StatusBadge {...VERIFICATION_STATUS[kyc.status]} />
      {kyc.submitted_at && (
        <p className="text-sm text-ink-muted">Sent {formatDateTime(kyc.submitted_at)}</p>
      )}
      {kyc.note && (
        <Alert tone="warning">
          <strong>Note from the reviewer:</strong> {kyc.note}
        </Alert>
      )}
    </div>
  );
}

function SubmitSection({ needed }: { needed: string }) {
  const submit = useApiMutation("post", "/kyc/submit/");
  return (
    <Section title="Send for review">
      <p className="max-w-prose">
        We need {needed}. You cannot change these while they are being checked.
      </p>
      <ErrorAlert error={submit.error} />
      <div className="flex flex-wrap gap-3">
        <Button busyLabel={submit.isPending && "Sending…"} onClick={() => submit.mutate({})}>
          Send for review
        </Button>
        <LinkButton to="/profile" variant="secondary">
          Check your profile
        </LinkButton>
      </div>
    </Section>
  );
}

/** Identity checks for students and businesses. */
export function VerificationPage() {
  const guide = GUIDE[useUser().role === "business" ? "business" : "student"];
  const status = useApi("/kyc/status/");
  const documents = useApi("/kyc/documents/");
  const isEditable = status.data?.status === "unsubmitted" || status.data?.status === "rejected";

  return (
    <Page title="Verification" intro="Our team checks your documents before you can take work or post shifts.">
      <QueryView query={status}>{(kyc) => <StatusSummary kyc={kyc} />}</QueryView>
      <Section title="Your documents">
        <QueryView query={documents}>
          {(items) =>
            items.length === 0 ? (
              <Empty title="No documents added yet." />
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {items.map((item) => (
                  <DocumentRow key={item.id} document={item} canDelete={isEditable} />
                ))}
              </ul>
            )
          }
        </QueryView>
      </Section>
      {isEditable && (
        <>
          <Section title="Add a document">
            <UploadForm types={guide.types} />
          </Section>
          <SubmitSection needed={guide.needed} />
        </>
      )}
    </Page>
  );
}
