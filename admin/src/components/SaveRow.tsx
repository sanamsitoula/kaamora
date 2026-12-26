import { Alert } from "./Alert";
import { Button } from "./Button";

/** The end of a settings form: what went wrong or right, then the button. */
export function SaveRow({
  error,
  isSaved,
  isSaving,
}: {
  error: string | undefined;
  isSaved: boolean;
  isSaving: boolean;
}) {
  return (
    <div className="grid justify-items-start gap-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busyLabel={isSaving && "Saving…"}>
          Save
        </Button>
        <p role="status">{isSaved && !isSaving && !error ? "Saved." : ""}</p>
      </div>
    </div>
  );
}
