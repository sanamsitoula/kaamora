import { useState } from "react";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Job } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { Facts, Page, Section } from "../../components/layout";
import { NotFound } from "../../components/NotFound";
import { QueryView } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { formatPaisa } from "../../lib/money";
import { formatPlace } from "../../lib/place";
import { JOB_STATUS } from "../../lib/status";
import { useIdParam } from "../../routes/useIdParam";
import { PostShiftForm } from "./PostShiftForm";

function CloseJob({ job }: { job: Job }) {
  const [isOpen, setIsOpen] = useState(false);
  const close = useApiMutation("post", "/business/jobs/{id}/close/");
  return (
    <>
      <Button variant="danger" onClick={() => setIsOpen(true)}>
        Close job
      </Button>
      {isOpen && (
        <ActionDialog
          title="Close this job?"
          confirmLabel="Close job"
          busyLabel="Closing…"
          isDanger
          action={close}
          onConfirm={() =>
            close.mutate({ path: { id: job.id } }, { onSuccess: () => setIsOpen(false) })
          }
          onClose={() => setIsOpen(false)}
        >
          <p>You cannot post more shifts for it. Shifts you already posted carry on.</p>
        </ActionDialog>
      )}
    </>
  );
}

function JobDetail({ job }: { job: Job }) {
  const isOpen = job.status === "open";
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge {...JOB_STATUS[job.status]} />
        {isOpen && <CloseJob job={job} />}
      </div>
      <Section title="Details">
        <Facts
          items={[
            ["Pay per hour", formatPaisa(job.hourly_pay_paisa)],
            ["Kind of work", job.category_name],
            ["Where", formatPlace(job)],
            ["In someone's home", job.is_home_visit ? "Yes" : "No"],
            ["About the work", job.description],
          ]}
        />
      </Section>
      {isOpen && (
        <Section title="Post a shift">
          <PostShiftForm jobId={job.id} />
        </Section>
      )}
    </>
  );
}

export function JobPage() {
  const id = useIdParam();
  const query = useApi("/business/jobs/{id}/", { path: { id: id ?? 0 } }, { enabled: id !== null });
  if (id === null) return <NotFound />;
  return (
    <Page title={query.data?.title ?? "Job"}>
      <QueryView query={query}>{(job) => <JobDetail job={job} />}</QueryView>
    </Page>
  );
}
