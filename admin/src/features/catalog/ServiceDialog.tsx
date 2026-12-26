import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Category, Service } from "../../api/types";
import { Dialog } from "../../components/Dialog";
import { DialogActions } from "../../components/DialogActions";
import { CheckboxField, SelectField, TextAreaField, TextField } from "../../components/fields";
import { QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";
import { hundredthsToInput } from "../../lib/money";
import { nprAmount, requiredChoice, requiredText } from "../../lib/schemas";

const DURATION_STEP = 30;
const MAX_DURATION = 720;
/** The most the API returns at once; far more categories than anyone could scan. */
const ALL_CATEGORIES = { query: { page_size: 100 } };

const schema = z.object({
  category: requiredChoice("Choose a category."),
  name: requiredText(100, "Enter a name."),
  description: z.string().trim().max(1000, "Use at most 1000 characters."),
  hourly_rate_paisa: nprAmount,
  min_duration_minutes: z.coerce
    .number<string>("Enter whole minutes.")
    .int("Enter whole minutes.")
    .min(DURATION_STEP, "At least 30 minutes.")
    .max(MAX_DURATION, "At most 720 minutes.")
    .multipleOf(DURATION_STEP, "Use steps of 30 minutes."),
  is_home_visit: z.boolean(),
  is_active: z.boolean(),
});

const FIELDS = [
  "category", "name", "description", "hourly_rate_paisa", "min_duration_minutes", "is_home_visit", "is_active",
] as const;

function ServiceForm({
  service,
  categories,
  onClose,
}: {
  service: Service | null;
  categories: readonly Category[];
  onClose: () => void;
}) {
  const create = useApiMutation("post", "/ops/services/");
  const update = useApiMutation("patch", "/ops/services/{id}/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      category: String(service?.category ?? ""),
      name: service?.name ?? "",
      description: service?.description ?? "",
      hourly_rate_paisa: service ? hundredthsToInput(service.hourly_rate_paisa) : "",
      min_duration_minutes: String(service?.min_duration_minutes ?? 60),
      is_home_visit: service?.is_home_visit ?? false,
      is_active: service?.is_active ?? true,
    },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      if (service) await update.mutateAsync({ path: { id: service.id }, body });
      else await create.mutateAsync({ body });
      onClose();
    } catch (error) {
      showApiError(error, setError, FIELDS);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <TextField label="Name" error={errors.name?.message} {...register("name")} />
      <SelectField
        label="Category"
        placeholder="Choose one"
        options={categories.map(({ id, name }) => ({ value: id, label: name }))}
        error={errors.category?.message}
        {...register("category")}
      />
      <TextAreaField
        label="Description"
        required={false}
        rows={2}
        error={errors.description?.message}
        {...register("description")}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <TextField
          label="Price an hour (NPR)"
          hint="What the customer pays."
          inputMode="decimal"
          error={errors.hourly_rate_paisa?.message}
          {...register("hourly_rate_paisa")}
        />
        <TextField
          label="Shortest booking (minutes)"
          hint="In steps of 30."
          inputMode="numeric"
          error={errors.min_duration_minutes?.message}
          {...register("min_duration_minutes")}
        />
      </div>
      <CheckboxField label="The work is at the customer's home" {...register("is_home_visit")} />
      <CheckboxField label="In use" {...register("is_active")} />
      <DialogActions
        error={errors.root?.message}
        submitLabel="Save"
        busyLabel="Saving…"
        isBusy={isSubmitting}
        onClose={onClose}
      />
    </form>
  );
}

export function ServiceDialog({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const categories = useApi("/ops/categories/", ALL_CATEGORIES);
  return (
    <Dialog title={service ? `Edit ${service.name}` : "Add service"} onClose={onClose}>
      <QueryView query={categories}>
        {({ results }) => <ServiceForm service={service} categories={results} onClose={onClose} />}
      </QueryView>
    </Dialog>
  );
}
