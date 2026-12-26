import { Link } from "react-router";

import type { Job } from "../../api/types";
import { LinkButton } from "../../components/Button";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { formatPaisa } from "../../lib/money";
import { JOB_STATUS } from "../../lib/status";

function JobRow({ job }: { job: Job }) {
  return (
    <li className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
      <div className="min-w-0">
        <h2 className="text-lg font-bold">
          <Link
            to={`/business/jobs/${job.id}`}
            className="underline-offset-4 after:absolute after:inset-0 hover:underline"
          >
            {job.title}
          </Link>
        </h2>
        <p className="text-ink-muted">
          {job.category_name}, {job.zone_name}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge {...JOB_STATUS[job.status]} />
        <span className="font-bold tabular-nums">{formatPaisa(job.hourly_pay_paisa)} an hour</span>
      </div>
    </li>
  );
}

export function JobsPage() {
  return (
    <Page
      title="Jobs"
      intro="A job describes the work and the pay. Post shifts under it."
      actions={<LinkButton to="/business/jobs/new">Create job</LinkButton>}
    >
      <PagedList
        path="/business/jobs/"
        label="Jobs"
        empty={<Empty title="No jobs yet">Create a job, then post its first shift.</Empty>}
      >
        {(jobs) => (
          <ul className="divide-y divide-line border-y border-line">
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} />
            ))}
          </ul>
        )}
      </PagedList>
    </Page>
  );
}
