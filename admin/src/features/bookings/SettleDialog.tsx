import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useApiMutation } from "../../api/hooks";
import type { Booking } from "../../api/types";
import { Dialog } from "../../components/Dialog";
import { DialogActions } from "../../components/DialogActions";
import { TextAreaField, TextField } from "../../components/fields";
import { showApiError } from "../../lib/forms";
import { formatPaisa, hundredthsToInput } from "../../lib/money";
import { nprAmountOrZero, requiredText } from "../../lib/schemas";

const schema = z.object({
  price_paisa: nprAmountOrZero,
  payout_paisa: nprAmountOrZero,
  note: requiredText(300, "Say why the amounts change."),
});

const toInput = (paisa: number | null) => (paisa === null ? "" : hundredthsToInput(paisa));

/** Set the final bill when the work did not go as agreed. */
export function SettleDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const settle = useApiMutation("post", "/ops/bookings/{id}/settle/");
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      price_paisa: toInput(booking.due_paisa),
      payout_paisa: toInput(booking.payout_paisa),
      note: "",
    },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (body) => {
    try {
      await settle.mutateAsync({ path: { id: booking.id }, body });
      onClose();
    } catch (error) {
      showApiError(error, setError, ["price_paisa", "payout_paisa", "note"]);
    }
  });

  return (
    <Dialog title={`Settle booking ${booking.id}`} onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <p>
          This completes the booking at the amounts below.
          {booking.price_paisa !== null && ` The agreed price was ${formatPaisa(booking.price_paisa)}.`}
        </p>
        <TextField
          label="Customer pays (NPR)"
          inputMode="decimal"
          error={errors.price_paisa?.message}
          {...register("price_paisa")}
        />
        <TextField
          label="Student receives (NPR)"
          inputMode="decimal"
          error={errors.payout_paisa?.message}
          {...register("payout_paisa")}
        />
        <TextAreaField
          label="Reason"
          hint="The customer and the student both see this."
          error={errors.note?.message}
          {...register("note")}
        />
        <DialogActions
          error={errors.root?.message}
          submitLabel="Settle booking"
          busyLabel="Settling…"
          isBusy={isSubmitting}
          onClose={onClose}
        />
      </form>
    </Dialog>
  );
}
