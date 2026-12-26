import { AxiosError } from "axios";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { failure, fakeApi, keysOf } from "../test/fakeApi";
import { http, refreshAccessToken, setAccessToken, setSessionLostHandler, withCrossTabLock } from "./client";
import { toApiError } from "./errors";
import { request } from "./request";

const onLost = vi.fn();

beforeEach(() => {
  onLost.mockReset();
  setSessionLostHandler(onLost);
  setAccessToken("old");
});

/** /me/ works with the new token only. */
const expiring = {
  "GET /me/": ({ headers }: { headers: Record<string, unknown> }) =>
    headers["Authorization"] === "Bearer new" ? { data: { id: 1 } } : failure(401, "Expired."),
};

describe("sessions", () => {
  test("many expired requests share one refresh and each is retried once", async () => {
    const calls = fakeApi({ ...expiring, "POST /auth/refresh/": { data: { access: "new" } } });

    const results = await Promise.all([1, 2, 3].map(() => request("get", "/me/")));

    expect(results).toHaveLength(3);
    expect(keysOf(calls).filter((key) => key === "POST /auth/refresh/")).toHaveLength(1);
    expect(keysOf(calls).filter((key) => key === "GET /me/")).toHaveLength(6);
    expect(onLost).not.toHaveBeenCalled();
  });

  test("signs out when the refresh is refused", async () => {
    fakeApi({ ...expiring, "POST /auth/refresh/": failure(401, "Please sign in again.") });
    await expect(request("get", "/me/")).rejects.toMatchObject({ status: 401 });
    expect(onLost).toHaveBeenCalledOnce();
  });

  test("signs out when the retry is refused too, without looping", async () => {
    const calls = fakeApi({
      "GET /me/": failure(401, "No."),
      "POST /auth/refresh/": { data: { access: "new" } },
    });
    await expect(request("get", "/me/")).rejects.toMatchObject({ status: 401 });
    expect(calls).toHaveLength(3);
    expect(onLost).toHaveBeenCalledOnce();
  });

  test("keeps the session when the refresh fails for want of a server", async () => {
    fakeApi({ ...expiring, "POST /auth/refresh/": { status: 503 } });
    await expect(request("get", "/me/")).rejects.toMatchObject({ status: 503 });
    expect(onLost).not.toHaveBeenCalled();
  });

  test("a wrong password does not trigger a refresh", async () => {
    const calls = fakeApi({ "POST /auth/staff/login/": failure(401, "Wrong code.") });
    await expect(
      request("post", "/auth/staff/login/", { body: { phone: "1", password: "x" } }),
    ).rejects.toMatchObject({ message: "Wrong code." });
    expect(calls).toHaveLength(1);
  });

  test("a refresh that was in flight cannot revive a session that has ended", async () => {
    const calls = fakeApi({
      "GET /me/": { data: {} },
      "POST /auth/refresh/": () => {
        setAccessToken(null);
        return { data: { access: "new" } };
      },
    });
    await expect(refreshAccessToken()).rejects.toMatchObject({ status: 401 });
    await request("get", "/me/");
    expect(calls.at(-1)?.headers).not.toHaveProperty("Authorization");
  });
});

describe("a late 401 from an earlier session", () => {
  test.each([
    ["a new sign-in", "second"],
    ["signing out", null],
  ])("changes nothing after %s", async (_name, next) => {
    let answer: (reply: { status: number }) => void = () => undefined;
    const calls = fakeApi({
      "GET /me/": () => new Promise((resolve) => (answer = resolve)),
      "POST /auth/refresh/": failure(401, "Please sign in again."),
    });
    const late = request("get", "/me/");
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    setAccessToken(next);
    answer({ status: 401 });

    await expect(late).rejects.toMatchObject({ status: 401 });
    expect(keysOf(calls)).toEqual(["GET /me/"]);
    expect(onLost).not.toHaveBeenCalled();
  });
});

describe("requests", () => {
  test("identify the browser client and allow cookies", async () => {
    const calls = fakeApi({ "GET /me/": { data: {} } });
    await request("get", "/me/");
    expect(calls[0]?.headers).toMatchObject({ "X-Client": "admin", Authorization: "Bearer old" });
    expect(http.defaults.withCredentials).toBe(true);
  });

  test("give up after 15 seconds, or 60 for an upload", async () => {
    const calls = fakeApi({ "GET /me/": { data: {} }, "POST /ops/zones/": { data: {} } });
    await request("get", "/me/");
    await request("post", "/ops/zones/", { body: new FormData() });
    expect(calls.map((call) => call.timeout)).toEqual([15_000, 60_000]);
  });

  test("escape path values and send extra headers", async () => {
    const calls = fakeApi({});
    await expect(
      request("get", "/ops/bookings/{id}/", { path: { id: "../me" }, headers: { "Idempotency-Key": "k-1" } }),
    ).rejects.toThrow();
    expect(calls[0]).toMatchObject({ key: "GET /ops/bookings/..%2Fme/", headers: { "Idempotency-Key": "k-1" } });
  });

  test("refuse to run with a path value missing", async () => {
    await expect(request("get", "/ops/bookings/{id}/")).rejects.toThrow("Missing path parameter: id");
  });
});

describe("errors", () => {
  test.each([
    ["ERR_NETWORK", true, "network"],
    ["ECONNABORTED", true, "timeout"],
    ["ERR_NETWORK", false, "offline"],
  ])("%s while online=%s is reported as %s", async (code, isOnline, expected) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(isOnline);
    http.defaults.adapter = (config) => Promise.reject(new AxiosError("Failed", code, config));
    await expect(request("get", "/me/")).rejects.toMatchObject({ status: 0, code: expected });
    vi.restoreAllMocks();
  });

  test("anything unexpected becomes a plain message", () => {
    expect(toApiError(new TypeError("x is undefined")).message).not.toContain("undefined");
  });

  test("nested field errors become a flat list of messages", async () => {
    fakeApi({ "GET /me/": failure(400, "Bad.", { skills: { 0: ["Unknown skill."] } }) });
    await expect(request("get", "/me/")).rejects.toMatchObject({
      message: "Bad.",
      fields: { skills: ["Unknown skill."] },
    });
  });

  test.each([
    [413, /too large/],
    [429, /Too many/],
    [502, /our side/],
    [418, /did not work/],
  ])("a %i without a message still says something useful", async (status, text) => {
    fakeApi({ "GET /me/": { status, data: "<html>" } });
    await expect(request("get", "/me/")).rejects.toThrow(text);
  });
});

test("without navigator.locks, tasks in one tab still wait for each other", async () => {
  vi.stubGlobal("navigator", {});
  const order: string[] = [];
  const slow = withCrossTabLock(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    order.push("refresh");
    throw new Error("refused");
  });
  const next = withCrossTabLock(() => Promise.resolve(order.push("sign out")));
  await expect(slow).rejects.toThrow("refused");
  await next;
  vi.unstubAllGlobals();
  expect(order).toEqual(["refresh", "sign out"]);
});
