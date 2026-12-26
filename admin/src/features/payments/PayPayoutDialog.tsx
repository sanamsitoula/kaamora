import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import type { OpsPayout } from "../../api/types";
import { Dialog } from "../../components/Dialog";
import { DialogActions } from "../../components/DialogActions";
import { SelectField, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { formatPaisa } from "../../lib/money";
import { requiredText } from "../../lib/schemas";
import { optionsFor, PAYMENT_METHODS } from "../../lib/status";

const schema = z.object({
  method: z.enum(["cash", "bank", "esewa", "khalti"], "Choose how you paid."),
  reference: requiredText(100, "Enter the receipt or transaction number."),
});

export function PayPayoutDialog({ payout, onClose }: { payout: OpsPayout; onClose: () => void }) {
  const pay = useApiMutation("post", "/ops/payouts/{id}/pay/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { reference: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      await pay.mutateAsync({ path: { id: payout.id }, body });
      onClose();
    } catch (error) {
      showApiError(error, setError, ["method", "reference"]);
    }
  });

  return (
    <Dialog title={`Record payout to ${payout.student_name}`} onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <p>
          Send <strong>{formatPaisa(payout.amount_paisa)}</strong> to {payout.student_phone} first, then
          record it. This cannot be undone.
        </p>
        <SelectField
          label="Method"
          placeholder="Choose one"
          options={optionsFor(PAYMENT_METHODS)}
          error={errors.method?.message}
          {...register("method")}
        />
        <TextField
          label="Reference"
          hint="Receipt or transaction number."
          error={errors.reference?.message}
          {...register("reference")}
        />
        <DialogActions
          error={errors.root?.message}
          submitLabel="Record as paid"
          busyLabel="Recording…"
          isBusy={isSubmitting}
          onClose={onClose}
        />
      </form>
    </Dialog>
  );
}
