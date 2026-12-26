import { type ReactNode, type SubmitEvent, useState } from "react";

import type { ApiError } from "../api/errors";
import { ErrorAlert } from "./Alert";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { TextAreaField } from "./fields";

interface NoteSettings {
  label: string;
  hint?: string;
  required?: boolean;
  maxLength: number;
  /** The API's name for the field, so its error lands beside the input. */
  field: string;
}

/** Ask before doing something that is hard to undo, with an optional note. */
export function ActionDialog({
  title,
  children,
  confirmLabel,
  busyLabel,
  dismissLabel = "Go back",
  isDanger = false,
  note,
  action,
  onConfirm,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  dismissLabel?: string;
  isDanger?: boolean;
  note?: NoteSettings;
  action: { isPending: boolean; error: ApiError | null };
  onConfirm: (note: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [isMissing, setIsMissing] = useState(false);
  const fieldError = note && action.error?.fields[note.field]?.[0];

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const missing = Boolean(note?.required) && text.trim() === "";
    setIsMissing(missing);
    if (!missing) onConfirm(text.trim());
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        {children}
        {note && (
          <TextAreaField
            label={note.label}
            hint={note.hint}
            required={Boolean(note.required)}
            maxLength={note.maxLength}
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={isMissing ? "Write a short note first." : fieldError}
          />
        )}
        {!fieldError && <ErrorAlert error={action.error} />}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            {dismissLabel}
          </Button>
          <Button
            type="submit"
            variant={isDanger ? "danger" : "primary"}
            busyLabel={action.isPending && busyLabel}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
