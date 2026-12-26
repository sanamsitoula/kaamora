import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { vi } from "vitest";

import { http } from "../api/client";

export interface Call {
  key: string;
  body: unknown;
  params: Record<string, unknown>;
  headers: Record<string, unknown>;
  timeout: number | undefined;
}

type Reply = { status?: number; data?: unknown };
type Handler = Reply | ((call: Call) => Reply | Promise<Reply>);

export const page = (results: unknown[], count = results.length): Reply => ({
  data: { count, next: null, previous: null, results },
});

export const failure = (
  status: number,
  message: string,
  fields: Record<string, unknown> = {},
  code = "error",
): Reply => ({ status, data: { error: { code, message, fields } } });

/** Answers requests from a table such as `{"GET /me/": {data: user}}` and records them. */
export function fakeApi(routes: Record<string, Handler>): Call[] {
  const calls: Call[] = [];
  http.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const raw: unknown = config.data;
    const call: Call = {
      key: `${(config.method ?? "get").toUpperCase()} ${config.url ?? ""}`,
      body: typeof raw === "string" ? JSON.parse(raw) : raw,
      params: (config.params ?? {}) as Record<string, unknown>,
      headers: config.headers.toJSON(),
      timeout: config.timeout,
    };
    calls.push(call);
    const handler = routes[call.key] ?? failure(404, `No fake for ${call.key}`);
    const { status = 200, data = null } = typeof handler === "function" ? await handler(call) : handler;
    const response: AxiosResponse = { data, status, statusText: "", headers: {}, config };
    if (status >= 400) {
      throw new AxiosError("Request failed", AxiosError.ERR_BAD_RESPONSE, config, null, response);
    }
    return response;
  };
  return calls;
}

/** What axios throws when no answer comes back. */
export const noAnswer = (): never => {
  throw new AxiosError("Network Error", AxiosError.ERR_NETWORK);
};

/** The browser says the connection is gone, and every request fails. */
export function goOffline(): void {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  window.dispatchEvent(new Event("offline"));
}

export const keysOf = (calls: Call[]) => calls.map((call) => call.key);
