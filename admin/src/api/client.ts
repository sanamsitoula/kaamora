import axios, { type InternalAxiosRequestConfig } from "axios";

import { API_URL, CLIENT_NAME } from "./config";
import { ApiError, toApiError } from "./errors";

interface RetriableConfig extends InternalAxiosRequestConfig {
  hasRetried?: boolean;
  /** The session this request was first sent in. */
  sessionEpoch?: number;
}

const TIMEOUT_MS = 15_000;

export const http = axios.create({
  baseURL: API_URL,
  timeout: TIMEOUT_MS,
  withCredentials: true,
  headers: { "X-Client": CLIENT_NAME },
});

// The access token lives here and nowhere else: script that reads storage finds nothing.
let accessToken: string | null = null;
// Bumped whenever the session changes, so a refresh that was already in flight
// cannot bring back a session the user has just ended.
let sessionEpoch = 0;
let refreshInFlight: Promise<string> | null = null;
let onSessionLost: () => void = () => undefined;

export function setAccessToken(token: string | null): void {
  accessToken = token;
  sessionEpoch += 1;
  refreshInFlight = null;
}

export function setSessionLostHandler(handler: () => void): void {
  onSessionLost = handler;
}

let lastTask: Promise<unknown> = Promise.resolve();

/** For browsers without navigator.locks: at least tasks in this tab take turns. */
function afterLastTask<T>(task: () => Promise<T>): Promise<T> {
  const result = lastTask.then(task, task);
  lastTask = result.catch(() => undefined);
  return result;
}

/**
 * Tabs share one rotating cookie, so only one may change it at a time: refreshing,
 * signing in and signing out all go through here. Not re-entrant.
 */
export function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (!("locks" in navigator)) return afterLastTask(task);
  return navigator.locks.request(`kaamsathi-refresh-${CLIENT_NAME}`, task);
}

async function requestNewToken(epoch: number): Promise<string> {
  const requireSameSession = () => {
    if (epoch !== sessionEpoch) throw new ApiError("Please sign in again.", 401);
  };
  const { data } = await withCrossTabLock(() => {
    // The session may have changed while waiting for the lock.
    requireSameSession();
    return http.post<{ access: string }>("/auth/refresh/", {});
  });
  requireSameSession();
  accessToken = data.access;
  return data.access;
}

/** Every caller that needs a new token while one is on its way gets the same promise. */
export function refreshAccessToken(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;
  const attempt = requestNewToken(sessionEpoch).finally(() => {
    if (refreshInFlight === attempt) refreshInFlight = null;
  });
  refreshInFlight = attempt;
  return attempt;
}

http.interceptors.request.use((config: RetriableConfig) => {
  config.sessionEpoch ??= sessionEpoch;
  if (accessToken) config.headers.set("Authorization", `Bearer ${accessToken}`);
  return config;
});

http.interceptors.response.use(undefined, async (error: unknown) => {
  const failure = toApiError(error);
  const config = axios.isAxiosError(error) ? (error.config as RetriableConfig | undefined) : undefined;
  const isAuthCall = config?.url?.startsWith("/auth/") ?? false;
  if (failure.status !== 401 || !config || isAuthCall) throw failure;
  // A late answer to an earlier session says nothing about this one.
  if (config.sessionEpoch !== sessionEpoch) throw failure;
  if (config.hasRetried) {
    onSessionLost();
    throw failure;
  }

  const sentWith = config.headers.get("Authorization");
  const isStale = accessToken !== null && sentWith !== `Bearer ${accessToken}`;
  const epoch = sessionEpoch;
  if (!isStale) {
    try {
      await refreshAccessToken();
    } catch (refreshError) {
      const reason = toApiError(refreshError);
      // Being offline is not a reason to sign someone out.
      if ((reason.status === 401 || reason.status === 403) && epoch === sessionEpoch) onSessionLost();
      throw reason;
    }
  }
  config.hasRetried = true;
  return http.request(config);
});
