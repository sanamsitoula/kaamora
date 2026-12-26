import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import { Dialog } from "../../components/Dialog";
import { DialogActions } from "../../components/DialogActions";
import { SelectField, TextAreaField, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { nprAmount, requiredText } from "../../lib/schemas";
import { optionsFor, PAYMENT_METHODS } from "../../lib/status";

const schema = z.object({
  type: z.enum(["booking", "shift"]),
  id: z.string().trim().regex(/^\d{1,9}$/, "Enter its number.").transform(Number),
  kind: z.enum(["payment", "refund"]),
  method: z.enum(["cash", "bank", "esewa", "khalti"], "Choose how it was paid."),
  amount_paisa: nprAmount,
  reference: requiredText(100, "Enter the receipt or transaction number."),
  note: z.string().trim().max(300, "Use at most 300 characters."),
});

export interface PaymentSubject {
  type: "booking" | "shift";
  id: number;
}

export function RecordPaymentDialog({
  subject,
  onClose,
}: {
  /** Fixed when opened from a booking or shift. */
  subject?: PaymentSubject;
  onClose: () => void;
}) {
  const record = useApiMutation("post", "/ops/payments/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: subject?.type ?? "booking",
      id: subject ? String(subject.id) : "",
      kind: "payment",
      amount_paisa: "",
      reference: "",
      note: "",
    },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ type, id, ...entry }) => {
    try {
      await record.mutateAsync({ body: { ...entry, [type]: id } });
      onClose();
    } catch (error) {
      showApiError(error, setError, ["kind", "method", "amount_paisa", "reference", "note"], {
        booking: "id",
        shift: "id",
      });
    }
  });

  return (
    <Dialog
      title={subject ? `Record money for ${subject.type} ${subject.id}` : "Record payment or refund"}
      onClose={onClose}
    >
      <form noValidate onSubmit={submit} className="grid gap-4">
        {!subject && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <SelectField
              label="For a"
              options={optionsFor({ booking: "Booking", shift: "Shift" })}
              error={errors.type?.message}
              {...register("type")}
            />
            <TextField label="Number" inputMode="numeric" error={errors.id?.message} {...register("id")} />
          </div>
        )}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <SelectField
            label="Kind"
            options={optionsFor({ payment: "Money received", refund: "Refund" })}
            error={errors.kind?.message}
            {...register("kind")}
          />
          <SelectField
            label="Method"
            placeholder="Choose one"
            options={optionsFor(PAYMENT_METHODS)}
            error={errors.method?.message}
            {...register("method")}
          />
        </div>
        <TextField
          label="Amount (NPR)"
          inputMode="decimal"
          error={errors.amount_paisa?.message}
          {...register("amount_paisa")}
        />
        <TextField
          label="Reference"
          hint="Receipt or transaction number. Each can be used once per method."
          error={errors.reference?.message}
          {...register("reference")}
        />
        <TextAreaField
          label="Note"
          required={false}
          rows={2}
          error={errors.note?.message}
          {...register("note")}
        />
        <p className="text-sm text-ink-muted">Entries cannot be edited. A mistake is corrected with a reversal.</p>
        <DialogActions
          error={errors.root?.message}
          submitLabel="Record entry"
          busyLabel="Recording…"
          isBusy={isSubmitting}
          onClose={onClose}
        />
      </form>
    </Dialog>
  );
}
