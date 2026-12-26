import { useMemo, useState } from "react";

import type { Service } from "../../api/types";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { PagedList } from "../../components/PagedList";
import { formatPaisa } from "../../lib/money";
import { formatDuration } from "../../lib/time";
import { ActiveBadge } from "./NamedList";
import { ServiceDialog } from "./ServiceDialog";

const makeColumns = (onEdit: (service: Service) => void): Columns<Service> => [
  { id: "name", header: "Service", cell: ({ row }) => <strong>{row.original.name}</strong> },
  { id: "category", header: "Category", cell: ({ row }) => row.original.category_name },
  { id: "rate", header: "Price an hour", cell: ({ row }) => formatPaisa(row.original.hourly_rate_paisa) },
  { id: "minimum", header: "Shortest booking", cell: ({ row }) => formatDuration(row.original.min_duration_minutes ?? 0) },
  { id: "visit", header: "Home visit", cell: ({ row }) => (row.original.is_home_visit ? "Yes" : "No") },
  { id: "active", header: "Status", cell: ({ row }) => <ActiveBadge isActive={row.original.is_active} /> },
  {
    id: "edit",
    header: "Change",
    cell: ({ row }) => (
      <Button size="small" variant="secondary" aria-label={`Edit ${row.original.name}`} onClick={() => onEdit(row.original)}>
        Edit
      </Button>
    ),
  },
];

export function ServiceList() {
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const columns = useMemo(() => makeColumns(setEditing), []);
  return (
    <>
      <div>
        <Button size="small" onClick={() => setEditing("new")}>
          Add service
        </Button>
      </div>
      <PagedList path="/ops/services/" label="Services" pageParam="service-page" empty="No services yet.">
        {(rows) => <DataTable caption="Services" columns={columns} rows={rows} />}
      </PagedList>
      {editing && (
        <ServiceDialog service={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
