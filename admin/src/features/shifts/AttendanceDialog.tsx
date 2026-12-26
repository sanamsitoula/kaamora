import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import type { Applicant } from "../../api/types";
import { Dialog } from "../../components/Dialog";
import { DialogActions } from "../../components/DialogActions";
import { TextAreaField, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { requiredText } from "../../lib/schemas";

const schema = z.object({
  paid_minutes: z
    .string()
    .trim()
    .regex(/^\d{1,4}$/, "Enter whole minutes, such as 90. Use 0 for a no-show.")
    .transform(Number),
  note: requiredText(300, "Say why the time changes."),
});

export function AttendanceDialog({ applicant, onClose }: { applicant: Applicant; onClose: () => void }) {
  const correct = useApiMutation("post", "/ops/applications/{id}/attendance/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { paid_minutes: String(applicant.paid_minutes ?? ""), note: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      await correct.mutateAsync({ path: { id: applicant.id }, body });
      onClose();
    } catch (error) {
      showApiError(error, setError, ["paid_minutes", "note"]);
    }
  });
  return (
    <Dialog title={`Correct time for ${applicant.full_name}`} onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <TextField
          label="Minutes to pay"
          inputMode="numeric"
          error={errors.paid_minutes?.message}
          {...register("paid_minutes")}
        />
        <TextAreaField
          label="Reason"
          hint="The student and the business both see this."
          error={errors.note?.message}
          {...register("note")}
        />
        <DialogActions
          error={errors.root?.message}
          submitLabel="Save time"
          busyLabel="Saving…"
          isBusy={isSubmitting}
          onClose={onClose}
        />
      </form>
    </Dialog>
  );
}
