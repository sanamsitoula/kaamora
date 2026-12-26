import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { PlatformConfig } from "../../api/types";
import { TextField } from "../../components/fields";
import { Page } from "../../components/layout";
import { SaveRow } from "../../components/SaveRow";
import { QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";
import { hundredthsToInput } from "../../lib/money";
import { commissionPercent, nprAmountOrZero } from "../../lib/schemas";
import { formatDateTime } from "../../lib/time";

const schema = z.object({
  min_hourly_wage_paisa: nprAmountOrZero,
  commission_bps: commissionPercent,
});

function ConfigForm({ config }: { config: PlatformConfig }) {
  const save = useApiMutation("patch", "/ops/config/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      min_hourly_wage_paisa: hundredthsToInput(config.min_hourly_wage_paisa ?? 0),
      commission_bps: hundredthsToInput(config.commission_bps),
    },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      await save.mutateAsync({ body });
    } catch (error) {
      showApiError(error, setError, ["min_hourly_wage_paisa", "commission_bps"]);
    }
  });
  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      <TextField
        label="Minimum pay per hour (NPR)"
        hint="Jobs and services below this are refused. Confirm the legal figure with a lawyer."
        inputMode="decimal"
        error={errors.min_hourly_wage_paisa?.message}
        {...register("min_hourly_wage_paisa")}
      />
      <TextField
        label="Commission (%)"
        hint="From 0 to 50. Applies to new bookings and shifts only."
        inputMode="decimal"
        error={errors.commission_bps?.message}
        {...register("commission_bps")}
      />
      <p className="text-sm text-ink-muted">Last changed {formatDateTime(config.updated_at)}.</p>
      <SaveRow error={errors.root?.message} isSaved={save.isSuccess} isSaving={isSubmitting} />
    </form>
  );
}

export function SettingsPage() {
  const query = useApi("/ops/config/");
  return (
    <Page title="Settings">
      <QueryView query={query}>{(config) => <ConfigForm config={config} />}</QueryView>
    </Page>
  );
}
