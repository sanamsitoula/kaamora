import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  refreshAccessToken,
  setAccessToken,
  setSessionLostHandler,
  withCrossTabLock,
} from "../api/client";
import { CLIENT_NAME } from "../api/config";
import { toApiError } from "../api/errors";
import { request } from "../api/request";
import type { Session, User } from "../api/types";
import { AuthContext, type AuthState } from "./context";

/**
 * Drops everything that belongs to a person. The public catalog stays: removing a
 * request that a public page is waiting for would leave that page loading for ever.
 */
function forgetPersonalData(queries: QueryClient) {
  queries.removeQueries({ predicate: ({ queryKey }) => !String(queryKey[0]).startsWith("/catalog/") });
  queries.getMutationCache().clear();
}

type TabMessage = "signed-in" | "signed-out";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const channel = useRef<BroadcastChannel | null>(null);
  /** Counts session changes, so a slow restore cannot undo a newer one. */
  const change = useRef(0);

  const forget = useCallback(
    (isDeliberate: boolean) => {
      change.current += 1;
      setAccessToken(null);
      forgetPersonalData(queries);
      setState({ status: "anonymous", isDeliberate });
    },
    [queries],
  );

  const forgetEverywhere = useCallback(() => {
    forget(true);
    channel.current?.postMessage("signed-out" satisfies TabMessage);
  }, [forget]);

  /** Swap the refresh cookie for a session, on load or when another tab signs in. */
  const restore = useCallback(async () => {
    change.current += 1;
    const started = change.current;
    try {
      await refreshAccessToken();
      const user = await request("get", "/me/");
      if (started === change.current) setState({ status: "authenticated", user });
    } catch (error) {
      if (started !== change.current) return;
      const failure = toApiError(error);
      if (failure.status === 401 || failure.status === 403) forget(false);
      else setState({ status: "unreachable", message: failure.message });
    }
  }, [forget]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    return restore();
  }, [restore]);

  useEffect(() => {
    setSessionLostHandler(() => forget(false));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the network answers
    void restore();

    const tabs = new BroadcastChannel(`kaamsathi-session-${CLIENT_NAME}`);
    channel.current = tabs;
    tabs.onmessage = ({ data }: MessageEvent<TabMessage>) => {
      forget(data === "signed-out");
      if (data === "signed-in") void retry();
    };
    return () => {
      tabs.close();
      setSessionLostHandler(() => undefined);
    };
  }, [forget, restore, retry]);

  const signIn = useCallback(
    async (authenticate: () => Promise<Session>) => {
      const session = await withCrossTabLock(async () => {
        const started = await authenticate();
        change.current += 1;
        forgetPersonalData(queries);
        setAccessToken(started.access);
        return started;
      });
      const user = session.user ?? (await request("get", "/me/"));
      setState({ status: "authenticated", user });
      channel.current?.postMessage("signed-in" satisfies TabMessage);
    },
    [queries],
  );

  /** Throws when the server could not be told, because the cookie would still work. */
  const signOut = useCallback(async () => {
    await withCrossTabLock(async () => {
      await request("post", "/auth/logout/", { body: {} });
      forgetEverywhere();
    });
  }, [forgetEverywhere]);

  const value = useMemo(
    () => ({
      state,
      signIn,
      signOut,
      restore: retry,
      setUser: (user: User) => setState({ status: "authenticated", user }),
      forgetEverywhere,
    }),
    [state, signIn, signOut, retry, forgetEverywhere],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}
