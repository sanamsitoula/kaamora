import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { Category, Zone } from "../../api/types";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { CheckboxField, SelectField, TextAreaField, TextField } from "../../components/fields";
import { Page } from "../../components/layout";
import { QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";
import { nprAmount, requiredChoice, requiredText } from "../../lib/schemas";

const schema = z.object({
  title: requiredText(120, "Give the job a title."),
  description: requiredText(3000, "Describe the work."),
  category: requiredChoice("Choose a kind of work."),
  zone: requiredChoice("Choose an area."),
  address: requiredText(255, "Enter the address."),
  hourly_pay_paisa: nprAmount,
  is_home_visit: z.boolean(),
});

const toOptions = (items: (Category | Zone)[]) =>
  items.map(({ id, name }) => ({ value: id, label: name }));

function JobForm({ categories, zones }: { categories: Category[]; zones: Zone[] }) {
  const navigate = useNavigate();
  const create = useApiMutation("post", "/business/jobs/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      description: "",
      category: "",
      zone: "",
      address: "",
      hourly_pay_paisa: "",
      is_home_visit: false,
    },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      const job = await create.mutateAsync({ body });
      await navigate(`/business/jobs/${job.id}`, { replace: true });
    } catch (error) {
      showApiError(error, setError, [
        "title", "description", "category", "zone", "address", "hourly_pay_paisa", "is_home_visit",
      ]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-5">
      <TextField label="Job title" error={errors.title?.message} {...register("title")} />
      <TextAreaField
        label="About the work"
        hint="Tasks, what to wear, who to ask for."
        error={errors.description?.message}
        {...register("description")}
      />
      <SelectField
        label="Kind of work"
        placeholder="Choose one"
        options={toOptions(categories)}
        error={errors.category?.message}
        {...register("category")}
      />
      <SelectField
        label="Area"
        placeholder="Choose an area"
        options={toOptions(zones)}
        error={errors.zone?.message}
        {...register("zone")}
      />
      <TextField label="Address" error={errors.address?.message} {...register("address")} />
      <TextField
        label="Pay per hour (NPR)"
        hint="What each student receives. Our fee is added when you settle a shift."
        inputMode="decimal"
        error={errors.hourly_pay_paisa?.message}
        {...register("hourly_pay_paisa")}
      />
      <CheckboxField label="The work is in someone's home" {...register("is_home_visit")} />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <Button type="submit" busyLabel={isSubmitting && "Creating job…"}>
        Create job
      </Button>
    </form>
  );
}

export function NewJobPage() {
  const categories = useApi("/catalog/categories/");
  const zones = useApi("/catalog/zones/");
  return (
    <Page title="Create job">
      <QueryView query={categories}>
        {(categoryList) => (
          <QueryView query={zones}>
            {(zoneList) => <JobForm categories={categoryList} zones={zoneList} />}
          </QueryView>
        )}
      </QueryView>
    </Page>
  );
}
