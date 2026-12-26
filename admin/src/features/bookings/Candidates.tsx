import { useMemo } from "react";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Candidate } from "../../api/types";
import { ErrorAlert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Empty, QueryView } from "../../components/states";

const yesNo = (value: boolean) => (value ? "Yes" : "No");

const makeColumns = (assign: (id: number) => void, isBusy: boolean): Columns<Candidate> => [
  { id: "name", header: "Student", cell: ({ row }) => <strong>{row.original.full_name}</strong> },
  { id: "phone", header: "Mobile number", cell: ({ row }) => row.original.phone },
  { id: "zone", header: "Serves the area", cell: ({ row }) => yesNo(row.original.serves_zone) },
  { id: "skill", header: "Has the skill", cell: ({ row }) => yesNo(row.original.has_skill) },
  { id: "available", header: "Marked as free", cell: ({ row }) => yesNo(row.original.is_available) },
  {
    id: "assign",
    header: "Offer",
    cell: ({ row }) => (
      <Button
        size="small"
        disabled={isBusy}
        aria-label={`Offer to ${row.original.full_name}`}
        onClick={() => assign(row.original.id)}
      >
        Offer
      </Button>
    ),
  },
];

/** Verified students without a clash, best match first. The API ranks them. */
export function Candidates({ bookingId }: { bookingId: number }) {
  const path = { id: bookingId };
  const query = useApi("/ops/bookings/{id}/candidates/", { path });
  const { mutate, isPending, error } = useApiMutation("post", "/ops/bookings/{id}/assign/");
  const columns = useMemo(
    () => makeColumns((student) => mutate({ path: { id: bookingId }, body: { student } }), isPending),
    [bookingId, isPending, mutate],
  );
  return (
    <>
      <ErrorAlert error={error} />
      <QueryView query={query}>
        {(students) =>
          students.length === 0 ? (
            <Empty title="No verified student is free at this time." />
          ) : (
            <DataTable caption="Students who are free" columns={columns} rows={students} />
          )
        }
      </QueryView>
    </>
  );
}
