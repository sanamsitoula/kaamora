import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import type { User } from "../../api/types";
import { useAuth } from "../../auth/context";
import { TextField } from "../../components/fields";
import { SaveRow } from "../../components/SaveRow";
import { showApiError } from "../../lib/forms";
import { requiredText } from "../../lib/schemas";

const schema = z.object({ full_name: requiredText(120, "Enter your full name.") });

/** `isLocked` once operations have checked the name against the documents. */
export function NameForm({ user, isLocked }: { user: User; isLocked: boolean }) {
  const { setUser } = useAuth();
  const save = useApiMutation("patch", "/me/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { full_name: user.full_name ?? "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      setUser(await save.mutateAsync({ body }));
    } catch (error) {
      showApiError(error, setError, ["full_name"]);
    }
  });
  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      <TextField
        label="Full name"
        autoComplete="name"
        readOnly={isLocked}
        hint={isLocked ? "Locked during and after verification." : undefined}
        error={errors.full_name?.message}
        {...register("full_name")}
      />
      <SaveRow error={errors.root?.message} isSaved={save.isSuccess} isSaving={isSubmitting} />
    </form>
  );
}
