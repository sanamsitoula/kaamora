import { Link } from "react-router";

import type { Booking, BookingStatus } from "../../api/types";
import { type Columns, DataTable } from "../../components/DataTable";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { UrlFilter, useUrlFilter } from "../../components/UrlFilter";
import { formatPaisa } from "../../lib/money";
import { BOOKING_STATUS, optionsFor } from "../../lib/status";
import { formatDateTime, formatDuration } from "../../lib/time";

const STATUSES = Object.keys(BOOKING_STATUS) as BookingStatus[];

const money = (paisa: number | null) => (paisa === null ? "" : formatPaisa(paisa));

const COLUMNS: Columns<Booking> = [
  {
    id: "id",
    header: "Booking",
    cell: ({ row }) => (
      <Link to={`/bookings/${row.original.id}`} className="font-bold text-primary underline underline-offset-4">
        {row.original.id}
      </Link>
    ),
  },
  { id: "start", header: "Start", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.starts_at)}</span> },
  { id: "status", header: "Status", cell: ({ row }) => <StatusBadge {...BOOKING_STATUS[row.original.status]} /> },
  { id: "service", header: "Service", cell: ({ row }) => `${row.original.service_name}, ${formatDuration(row.original.duration_minutes)}` },
  { id: "zone", header: "Area", cell: ({ row }) => row.original.zone_name },
  { id: "customer", header: "Customer", cell: ({ row }) => row.original.customer.full_name },
  { id: "student", header: "Student", cell: ({ row }) => row.original.student?.full_name ?? "Nobody yet" },
  { id: "due", header: "Due", cell: ({ row }) => money(row.original.due_paisa) },
  { id: "paid", header: "Received", cell: ({ row }) => money(row.original.paid_paisa) },
];

export function BookingsPage() {
  const status = useUrlFilter("status", STATUSES);
  return (
    <Page title="Bookings">
      <UrlFilter name="status" label="Status" anyLabel="Every status" options={optionsFor(BOOKING_STATUS)} />
      <PagedList
        path="/ops/bookings/"
        label="Bookings"
        query={status ? { status } : {}}
        empty="No bookings match."
      >
        {(rows) => <DataTable caption="Bookings" columns={COLUMNS} rows={rows} />}
      </PagedList>
    </Page>
  );
}
