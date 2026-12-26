import axios from "axios";

export type FieldErrors = Record<string, string[]>;

/** The one error shape the rest of the app sees. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldErrors;

  constructor(message: string, status = 0, code = "error", fields: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function toMessages(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(toMessages);
  if (isRecord(value)) return Object.values(value).flatMap(toMessages);
  return [];
}

function fallbackMessage(status: number): string {
  if (status === 413) return "That file is too large.";
  if (status === 429) return "Too many attempts. Wait a little and try again.";
  if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return "That request did not work.";
}

/** No answer at all: say which kind, so people know whether to check their own connection. */
function connectionError(isTimeout: boolean): ApiError {
  if (!navigator.onLine) {
    return new ApiError("You are offline. Connect to the internet and try again.", 0, "offline");
  }
  return isTimeout
    ? new ApiError("The connection is too slow and the request timed out. Try again.", 0, "timeout")
    : new ApiError("Cannot reach KaamSathi. Check your connection and try again.", 0, "network");
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!axios.isAxiosError(error)) {
    return new ApiError("Something went wrong. Reload the page and try again.");
  }
  if (!error.response) {
    return connectionError(error.code === "ECONNABORTED" || error.code === "ETIMEDOUT");
  }
  const { status } = error.response;
  const data: unknown = error.response.data;
  const body = isRecord(data) && isRecord(data["error"]) ? data["error"] : {};
  const fields = isRecord(body["fields"]) ? body["fields"] : {};
  return new ApiError(
    typeof body["message"] === "string" && body["message"]
      ? body["message"]
      : fallbackMessage(status),
    status,
    typeof body["code"] === "string" ? body["code"] : "error",
    Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, toMessages(value)])),
  );
}
