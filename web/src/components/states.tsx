import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { ApiError } from "../api/errors";
import { Button } from "./Button";

/** Tall enough that the content replacing it does not push the page around. */
export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <p role="status" className="min-h-64 opacity-80">
      {label}…
    </p>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-ticket border border-dashed border-control px-4 py-6">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-ink-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-3 rounded-ticket border-2 border-danger bg-surface p-4 text-ink">
      <p>{error.message}</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** Old data after a failed refresh: still useful, but nobody should act on it unwarned. */
export function StaleNotice({ query }: { query: UseQueryResult }) {
  if (!query.isError) return null;
  return (
    <div role="alert" className="grid justify-items-start gap-3 rounded-ticket border-2 border-danger bg-surface p-4 text-ink">
      <p>
        <strong>Could not refresh. This may be out of date.</strong> {query.error.message}
      </p>
      <Button variant="secondary" onClick={() => void query.refetch()} busyLabel={query.isFetching && "Refreshing…"}>
        Refresh
      </Button>
    </div>
  );
}

/** Loading, error with retry, then the data. Emptiness is for the caller to judge. */
export function QueryView<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: NonNullable<T>) => ReactNode;
}) {
  if (query.data !== undefined && query.data !== null) {
    return (
      <>
        <StaleNotice query={query} />
        {children(query.data)}
      </>
    );
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <Loading />;
}
