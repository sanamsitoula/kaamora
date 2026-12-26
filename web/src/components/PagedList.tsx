import { type ReactNode, useEffect } from "react";
import { useSearchParams } from "react-router";

import { useApi } from "../api/hooks";
import type { Options, PathFor, Result } from "../api/request";
import { Button } from "./Button";
import { Empty, ErrorState, Loading, StaleNotice } from "./states";

const DEFAULT_PAGE_SIZE = 20;

type PagedPath = {
  [P in PathFor<"get">]: Result<"get", P> extends { count: number; results: unknown[] } ? P : never;
}[PathFor<"get">];

type Item<P extends PagedPath> =
  Result<"get", P> extends { results: (infer T)[] } ? T : never;

/** The page number lives in the URL, so Back and reload keep your place. */
export function usePageParam(name = "page"): [number, (page: number, options?: { replace: boolean }) => void] {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number.parseInt(params.get(name) ?? "1", 10) || 1);
  const setPage = (next: number, options?: { replace: boolean }) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next === 1) updated.delete(name);
      else updated.set(name, String(next));
      return updated;
    }, options);
  return [page, setPage];
}

export function Pagination({
  page,
  count,
  pageSize = DEFAULT_PAGE_SIZE,
  isDisabled = false,
  onChange,
  label,
}: {
  page: number;
  count: number;
  pageSize?: number;
  /** While the chosen page is still on its way. */
  isDisabled?: boolean;
  onChange: (page: number) => void;
  label: string;
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (pages === 1) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="secondary" disabled={isDisabled || page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <p aria-live="polite" className="text-ink-muted tabular-nums">
        Page {page} of {pages}
      </p>
      <Button variant="secondary" disabled={isDisabled || page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </nav>
  );
}

const withoutPage = (query: unknown) => JSON.stringify({ ...(query as object | null), page: 0 });

/** One paginated endpoint with every state a list needs. */
export function PagedList<P extends PagedPath>({
  path,
  query,
  label,
  empty,
  pageParam = "page",
  children,
}: {
  path: P;
  query?: Options<"get", P>["query"];
  label: string;
  empty: ReactNode;
  pageParam?: string;
  children: (items: Item<P>[]) => ReactNode;
}) {
  const [page, setPage] = usePageParam(pageParam);
  // Every paged endpoint takes `page`; the generic hides that from the compiler.
  const paged = { ...(query as object | undefined), page } as unknown as NonNullable<typeof query>;
  // Keep the old rows while turning pages, but not under a new filter they may not match.
  const keepPrevious = (earlier: unknown) => withoutPage(earlier) === withoutPage(paged);
  const result = useApi<P>(path, { query: paged }, { keepPrevious });
  const data = result.data as { count: number; results: Item<P>[] } | undefined;
  // The last row of a later page may be gone; the first page always exists.
  const isPastEnd = result.error?.status === 404 && page > 1;

  useEffect(() => {
    // While fetching, the 404 is an old answer: the page may have rows again.
    if (isPastEnd && !result.isFetching) setPage(1, { replace: true });
  });

  if (!data && result.isError && !isPastEnd) {
    return <ErrorState error={result.error} onRetry={() => void result.refetch()} />;
  }
  if (!data || isPastEnd) return <Loading label={`Loading ${label.toLowerCase()}`} />;
  return (
    <div className="grid gap-4">
      <StaleNotice query={result} />
      {data.count > 0 ? children(data.results) : typeof empty === "string" ? <Empty title={empty} /> : empty}
      <Pagination
        page={page}
        count={data.count}
        isDisabled={result.isPlaceholderData}
        onChange={setPage}
        label={`${label} pages`}
      />
    </div>
  );
}
