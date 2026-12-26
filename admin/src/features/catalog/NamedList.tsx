import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import type { Category, Zone } from "../../api/types";
import { Button } from "../../components/Button";
import { type Columns, DataTable } from "../../components/DataTable";
import { Dialog } from "../../components/Dialog";
import { DialogActions } from "../../components/DialogActions";
import { CheckboxField, TextField } from "../../components/fields";
import { PagedList } from "../../components/PagedList";
import { StatusBadge } from "../../components/StatusBadge";
import { showApiError } from "../../lib/forms";
import { requiredText } from "../../lib/schemas";

type Item = Category | Zone;

/** Categories and areas are the same shape: a name that can be turned off. */
const KINDS = {
  category: { label: "Categories", one: "category", list: "/ops/categories/", item: "/ops/categories/{id}/" },
  zone: { label: "Areas", one: "area", list: "/ops/zones/", item: "/ops/zones/{id}/" },
} as const;
type Kind = keyof typeof KINDS;

const schema = z.object({ name: requiredText(80, "Enter a name."), is_active: z.boolean() });

function ItemDialog({ kind, item, onClose }: { kind: Kind; item: Item | null; onClose: () => void }) {
  const { one, list, item: itemPath } = KINDS[kind];
  const create = useApiMutation("post", list);
  const update = useApiMutation("patch", itemPath);
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: item?.name ?? "", is_active: item?.is_active ?? true },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      if (item) await update.mutateAsync({ path: { id: item.id }, body });
      else await create.mutateAsync({ body });
      onClose();
    } catch (error) {
      showApiError(error, setError, ["name", "is_active"]);
    }
  });
  return (
    <Dialog title={item ? `Edit ${item.name}` : `Add ${one}`} onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <TextField label="Name" error={errors.name?.message} {...register("name")} />
        <CheckboxField label="In use" {...register("is_active")} />
        <DialogActions
          error={errors.root?.message}
          submitLabel="Save"
          busyLabel="Saving…"
          isBusy={isSubmitting}
          onClose={onClose}
        />
      </form>
    </Dialog>
  );
}

export function ActiveBadge({ isActive }: { isActive: boolean | undefined }) {
  return isActive ? <StatusBadge label="In use" tone="good" /> : <StatusBadge label="Off" tone="quiet" />;
}

const makeColumns = (onEdit: (item: Item) => void): Columns<Item> => [
  { id: "name", header: "Name", cell: ({ row }) => <strong>{row.original.name}</strong> },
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

export function NamedList({ kind }: { kind: Kind }) {
  const { label, one, list } = KINDS[kind];
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const columns = useMemo(() => makeColumns(setEditing), []);
  return (
    <>
      <div>
        <Button size="small" onClick={() => setEditing("new")}>
          Add {one}
        </Button>
      </div>
      <PagedList path={list} label={label} pageParam={`${kind}-page`} empty="Nothing here yet.">
        {(rows) => <DataTable caption={label} columns={columns} rows={rows} />}
      </PagedList>
      {editing && (
        <ItemDialog kind={kind} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
