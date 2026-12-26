import { Alert } from "./Alert";
import { Button } from "./Button";

/** The end of a form in a dialog. */
export function DialogActions({
  error,
  submitLabel,
  busyLabel,
  isBusy,
  onClose,
}: {
  error: string | undefined;
  submitLabel: string;
  busyLabel: string;
  isBusy: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Go back
        </Button>
        <Button type="submit" busyLabel={isBusy && busyLabel}>
          {submitLabel}
        </Button>
      </div>
    </>
  );
}
