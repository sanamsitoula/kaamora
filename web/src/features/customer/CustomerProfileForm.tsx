import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { CustomerProfile, Zone } from "../../api/types";
import { SelectField, TextField } from "../../components/fields";
import { SaveRow } from "../../components/SaveRow";
import { QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";

const schema = z.object({
  default_address: z.string().trim().max(255, "Use at most 255 characters."),
  default_zone: z.string().transform((value) => (value === "" ? null : Number(value))),
});

function EditForm({ profile, zones }: { profile: CustomerProfile; zones: Zone[] }) {
  const save = useApiMutation("patch", "/profiles/customer/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      default_address: profile.default_address ?? "",
      default_zone: String(profile.default_zone ?? ""),
    },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      await save.mutateAsync({ body });
    } catch (error) {
      showApiError(error, setError, ["default_address", "default_zone"]);
    }
  });
  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      <TextField
        label="Address"
        hint="Filled in for you when you book."
        required={false}
        autoComplete="street-address"
        error={errors.default_address?.message}
        {...register("default_address")}
      />
      <SelectField
        label="Area"
        required={false}
        placeholder="No usual area"
        options={zones.map((zone) => ({ value: zone.id, label: zone.name }))}
        error={errors.default_zone?.message}
        {...register("default_zone")}
      />
      <SaveRow error={errors.root?.message} isSaved={save.isSuccess} isSaving={isSubmitting} />
    </form>
  );
}

export function CustomerProfileForm() {
  const profile = useApi("/profiles/customer/");
  const zones = useApi("/catalog/zones/");
  return (
    <QueryView query={zones}>
      {(zoneList) => (
        <QueryView query={profile}>{(saved) => <EditForm profile={saved} zones={zoneList} />}</QueryView>
      )}
    </QueryView>
  );
}
