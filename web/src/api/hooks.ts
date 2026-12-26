import {
  type DefaultError,
  useMutation,
  type UseMutationResult,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";

import { type Method, type Options, type PathFor, request, type Result } from "./request";

interface QuerySettings {
  enabled?: boolean;
  refetchInterval?: number;
  /** Whether to go on showing the answer to an earlier query until the new one arrives. */
  keepPrevious?: (earlierQuery: unknown) => boolean;
}

/** Read from the API. The path and its parameters are the cache key. */
export function useApi<P extends PathFor<"get">>(
  path: P,
  options: Options<"get", P> = {},
  { keepPrevious, ...settings }: QuerySettings = {},
): UseQueryResult<Result<"get", P>> {
  return useQuery({
    queryKey: [path, options.path ?? null, options.query ?? null],
    queryFn: ({ signal }) => request("get", path, options, signal),
    placeholderData: (previous, previousQuery) =>
      keepPrevious?.(previousQuery?.queryKey[2]) ? previous : undefined,
    ...settings,
  });
}

/** Change something. Lists on screen are refreshed before the mutation settles. */
export function useApiMutation<M extends Exclude<Method, "get">, P extends PathFor<M>>(
  method: M,
  path: P,
  { refreshes = true }: { refreshes?: boolean } = {},
): UseMutationResult<Result<M, P>, DefaultError, Options<M, P>> {
  return useMutation({
    mutationFn: (options: Options<M, P>) => request(method, path, options),
    meta: { refreshes },
  });
}
