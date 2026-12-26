import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { useApiMutation } from "../../api/hooks";
import type { OpsUser, Role } from "../../api/types";
import { ActionDialog } from "../../components/ActionDialog";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { TextField } from "../../components/fields";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { UrlFilter, useUrlFilter } from "../../components/UrlFilter";
import { optionsFor, ROLES } from "../../lib/status";
import { formatDateTime } from "../../lib/time";

const ROLE_NAMES = Object.keys(ROLES) as Role[];

const makeColumns = (onChange: (user: OpsUser) => void): Columns<OpsUser> => [
  { id: "name", header: "Name", cell: ({ row }) => <strong>{row.original.full_name || "No name yet"}</strong> },
  { id: "phone", header: "Mobile number", cell: ({ row }) => row.original.phone },
  { id: "role", header: "Type", cell: ({ row }) => ROLES[row.original.role] },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) =>
      row.original.is_active ? <StatusBadge label="Active" tone="good" /> : <StatusBadge label="Suspended" tone="bad" />,
  },
  { id: "joined", header: "Joined", cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span> },
  { id: "seen", header: "Last sign-in", cell: ({ row }) => (row.original.last_login ? formatDateTime(row.original.last_login) : "Never") },
  {
    id: "change",
    header: "Access",
    cell: ({ row: { original } }) => {
      if (original.is_staff) return "Managed separately";
      const verb = original.is_active ? "Suspend" : "Restore";
      return (
        <Button
          size="small"
          variant={original.is_active ? "danger" : "secondary"}
          aria-label={`${verb} ${original.full_name || original.phone}`}
          onClick={() => onChange(original)}
        >
          {verb}
        </Button>
      );
    },
  },
];

const NOTE = { label: "Reason", field: "reason", maxLength: 300, required: true };

function AccessDialog({ user, onClose }: { user: OpsUser; onClose: () => void }) {
  const change = useApiMutation("post", "/ops/users/{id}/active/");
  const isSuspending = user.is_active;
  const name = user.full_name || user.phone;
  return (
    <ActionDialog
      title={isSuspending ? `Suspend ${name}?` : `Restore ${name}?`}
      confirmLabel={isSuspending ? "Suspend account" : "Restore account"}
      busyLabel="Saving…"
      isDanger={isSuspending}
      note={NOTE}
      action={change}
      onConfirm={(reason) =>
        change.mutate(
          { path: { id: user.id }, body: { is_active: !isSuspending, reason } },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    >
      <p>{isSuspending ? "They are signed out everywhere and cannot sign in." : "They can sign in again."}</p>
    </ActionDialog>
  );
}

function SearchForm() {
  const [params, setParams] = useSearchParams();
  const search = (form: FormData) => {
    const next = new URLSearchParams(params);
    const text = form.get("search");
    next.delete("page");
    if (typeof text === "string" && text.trim()) next.set("search", text.trim());
    else next.delete("search");
    setParams(next);
  };
  return (
    <form
      role="search"
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        search(new FormData(event.currentTarget));
      }}
    >
      <TextField label="Name or mobile number" name="search" type="search" maxLength={100} aria-required={false} defaultValue={params.get("search") ?? ""} />
      <Button type="submit" variant="secondary">
        Search
      </Button>
    </form>
  );
}

export function UsersPage() {
  const [params] = useSearchParams();
  const role = useUrlFilter("role", ROLE_NAMES);
  const search = params.get("search");
  const [changing, setChanging] = useState<OpsUser | null>(null);
  const columns = useMemo(() => makeColumns(setChanging), []);
  return (
    <Page title="Users">
      <div className="flex flex-wrap items-end gap-4">
        <SearchForm />
        <UrlFilter name="role" label="Type" anyLabel="Every type" options={optionsFor(ROLES)} />
      </div>
      <PagedList
        path="/ops/users/"
        label="Users"
        query={{ ...(role && { role }), ...(search && { search }) }}
        empty="No accounts match."
      >
        {(rows) => <DataTable caption="Users" columns={columns} rows={rows} />}
      </PagedList>
      {changing && <AccessDialog user={changing} onClose={() => setChanging(null)} />}
    </Page>
  );
}
