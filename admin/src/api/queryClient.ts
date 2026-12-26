import { MutationCache, QueryClient } from "@tanstack/react-query";

import type { ApiError } from "./errors";

declare module "@tanstack/react-query" {
  interface Register {
    defaultError: ApiError;
    mutationMeta: { refreshes?: boolean };
  }
}

const MAX_RETRIES = 2;
const STALE_MS = 15_000;

/** The server may have moved on, or done the work without managing to say so. */
const isOutcomeUnclear = ({ status }: ApiError) => status === 0 || status === 409 || status >= 500;

export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: async (_data, _variables, _result, mutation) => {
        // Statuses ripple between screens, so refresh everything that is visible.
        if (mutation.meta?.refreshes) await client.invalidateQueries();
      },
      onError: (error, _variables, _result, mutation) => {
        // Not awaited: the message must not wait for a server that is not answering.
        if (mutation.meta?.refreshes && isOutcomeUnclear(error)) void client.invalidateQueries();
      },
    }),
    defaultOptions: {
      queries: {
        // By default requests wait silently while the browser reports being offline.
        // Always trying means a failure is shown at once.
        networkMode: "always",
        refetchOnReconnect: true,
        staleTime: STALE_MS,
        // Only network trouble and server faults can fix themselves.
        retry: (failures, error) =>
          (error.status === 0 || error.status >= 500) && failures < MAX_RETRIES,
      },
      // Never hold a payment back and send it later, when someone may have entered it again.
      mutations: { networkMode: "always", retry: false },
    },
  });
  return client;
}

export const queryClient = createQueryClient();
