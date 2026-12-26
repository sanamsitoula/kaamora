import type { ReactNode } from "react";

import type { ApiError } from "../api/errors";

type Tone = "info" | "success" | "danger" | "warning";

const TONES: Record<Tone, string> = {
  info: "border-info",
  success: "border-primary",
  danger: "border-danger",
  warning: "border-marigold",
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`rounded-ticket border-2 bg-surface px-4 py-3 ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}

/** The API's own message, or nothing when there is no error. */
export function ErrorAlert({ error }: { error: ApiError | null | undefined }) {
  return error ? <Alert tone="danger">{error.message}</Alert> : null;
}
