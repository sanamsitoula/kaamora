import { useState } from "react";

import { useApiMutation } from "../../api/hooks";
import { ActionDialog } from "../../components/ActionDialog";
import { ChoiceGroup } from "../../components/fields";

const RATINGS = [
  { value: 5, label: "5, very good" },
  { value: 4, label: "4, good" },
  { value: 3, label: "3, fine" },
  { value: 2, label: "2, poor" },
  { value: 1, label: "1, very poor" },
];

export function ReviewDialog({ bookingId, onClose }: { bookingId: number; onClose: () => void }) {
  const send = useApiMutation("post", "/reviews/");
  const [rating, setRating] = useState<number | null>(null);
  const [isMissing, setIsMissing] = useState(false);

  return (
    <ActionDialog
      title="How did it go?"
      confirmLabel="Send rating"
      busyLabel="Sending…"
      note={{ label: "Comment", field: "comment", maxLength: 1000, hint: "The other person will see this." }}
      action={send}
      onConfirm={(comment) => {
        setIsMissing(rating === null);
        if (rating === null) return;
        send.mutate({ body: { booking: bookingId, rating, comment } }, { onSuccess: onClose });
      }}
      onClose={onClose}
    >
      <ChoiceGroup
        legend="Rating"
        type="radio"
        options={RATINGS}
        error={isMissing ? "Choose a rating." : undefined}
        inputProps={{ name: "rating", onChange: (event) => setRating(Number(event.target.value)) }}
      />
    </ActionDialog>
  );
}
