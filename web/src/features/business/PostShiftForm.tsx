import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { nepalDateTime } from "../../lib/schemas";

const schema = z
  .object({
    starts_at: nepalDateTime,
    ends_at: nepalDateTime,
    headcount: z.coerce
      .number<string>("Enter a number.")
      .int("Enter a whole number.")
      .min(1, "At least 1 student.")
      .max(200, "At most 200 students."),
  })
  .refine((shift) => shift.ends_at > shift.starts_at, {
    path: ["ends_at"],
    error: "Must be after the start.",
  });

export function PostShiftForm({ jobId }: { jobId: number }) {
  const navigate = useNavigate();
  const post = useApiMutation("post", "/business/jobs/{id}/shifts/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { starts_at: "", ends_at: "", headcount: "1" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      const shift = await post.mutateAsync({ path: { id: jobId }, body });
      await navigate(`/business/shifts/${shift.id}`);
    } catch (error) {
      showApiError(error, setError, ["starts_at", "ends_at", "headcount"]);
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid max-w-xl gap-4">
      <TextField
        label="Start"
        hint="Nepal time."
        type="datetime-local"
        error={errors.starts_at?.message}
        {...register("starts_at")}
      />
      <TextField
        label="End"
        hint="Nepal time, at most 12 hours after the start."
        type="datetime-local"
        error={errors.ends_at?.message}
        {...register("ends_at")}
      />
      <TextField
        label="Students needed"
        inputMode="numeric"
        error={errors.headcount?.message}
        {...register("headcount")}
      />
      {errors.root && <Alert tone="danger">{errors.root.message}</Alert>}
      <div>
        <Button type="submit" busyLabel={isSubmitting && "Posting shift…"}>
          Post shift
        </Button>
      </div>
    </form>
  );
}
