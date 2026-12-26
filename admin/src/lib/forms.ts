import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

import { toApiError } from "../api/errors";

/**
 * Put the API's field errors beside their inputs and the rest above the button.
 * `rename` covers inputs whose name differs from the API's.
 */
export function showApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
  rename: Partial<Record<string, FieldPath<T>>> = {},
): void {
  const failure = toApiError(error);
  let hasPlaced = false;
  for (const [name, messages] of Object.entries(failure.fields)) {
    const target = rename[name] ?? fields.find((field) => field === name);
    const message = messages[0];
    if (!target || !message) continue;
    setError(target, { type: "server", message }, { shouldFocus: !hasPlaced });
    hasPlaced = true;
  }
  if (!hasPlaced) setError("root", { type: "server", message: failure.message });
}
