import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApi, useApiMutation } from "../../api/hooks";
import type { BusinessProfile } from "../../api/types";
import { TextField } from "../../components/fields";
import { SaveRow } from "../../components/SaveRow";
import { QueryView } from "../../components/states";
import { showApiError } from "../../lib/forms";

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

const schema = z.object({
  business_name: optionalText(150),
  registration_number: optionalText(50),
  address: optionalText(255),
});

function EditForm({ profile }: { profile: BusinessProfile }) {
  const save = useApiMutation("patch", "/profiles/business/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      business_name: profile.business_name ?? "",
      registration_number: profile.registration_number ?? "",
      address: profile.address ?? "",
    },
  });
  const { errors, isSubmitting } = formState;
  const isLocked =
    profile.verification_status === "pending" || profile.verification_status === "approved";
  const lockedHint = isLocked ? "Locked during and after verification." : undefined;

  const submit = handleSubmit(async (body) => {
    try {
      await save.mutateAsync({ body });
    } catch (error) {
      showApiError(error, setError, ["business_name", "registration_number", "address"]);
    }
  });
  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      <TextField
        label="Business name"
        autoComplete="organization"
        readOnly={isLocked}
        hint={lockedHint}
        error={errors.business_name?.message}
        {...register("business_name")}
      />
      <TextField
        label="Registration number"
        readOnly={isLocked}
        hint={lockedHint}
        error={errors.registration_number?.message}
        {...register("registration_number")}
      />
      <TextField
        label="Business address"
        required={false}
        autoComplete="street-address"
        error={errors.address?.message}
        {...register("address")}
      />
      <SaveRow error={errors.root?.message} isSaved={save.isSuccess} isSaving={isSubmitting} />
    </form>
  );
}

export function BusinessProfileForm() {
  const query = useApi("/profiles/business/");
  return <QueryView query={query}>{(profile) => <EditForm profile={profile} />}</QueryView>;
}
