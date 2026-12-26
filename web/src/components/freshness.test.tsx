import { act, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { queryClient } from "../api/queryClient";
import { failure, goOffline, keysOf, noAnswer, page } from "../test/fakeApi";
import { makeBooking } from "../test/fixtures";
import { openApp } from "../test/render";

const refresh = () => act(() => queryClient.invalidateQueries());

test("offline, a screen says so instead of loading for ever", async () => {
  const { user } = openApp("/customer/bookings", "customer", {
    "GET /bookings/": page([]),
    "GET /disputes/": noAnswer,
  });
  await screen.findByText("No bookings yet");
  goOffline();
  await user.click(screen.getByText("Disputes"));
  expect(await screen.findByText(/You are offline/, {}, { timeout: 8_000 })).toBeVisible();
});

test("offline, an action fails at once and is not sent again later", async () => {
  let isUp = true;
  const { user, calls } = openApp("/customer/bookings/11", "customer", {
    "GET /bookings/11/": () => (isUp ? { data: makeBooking() } : noAnswer()),
    "POST /bookings/11/cancel/": noAnswer,
  });
  await user.click(await screen.findByRole("button", { name: "Cancel booking" }));
  isUp = false;
  goOffline();
  const confirm = screen.getAllByRole("button", { name: "Cancel booking" }).at(-1);
  await user.click(confirm as HTMLElement);
  expect(await screen.findByText(/^You are offline/)).toBeVisible();

  isUp = true;
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  await refresh();
  expect(keysOf(calls).filter((key) => key.startsWith("POST /bookings"))).toHaveLength(1);
});

test("a failed refresh keeps the list, warns, and recovers", async () => {
  let isUp = true;
  const { user } = openApp("/customer/bookings", "customer", {
    "GET /bookings/": () => (isUp ? page([makeBooking()]) : failure(403, "Not now.")),
  });
  await screen.findByText("Home tutoring");
  isUp = false;
  await refresh();
  expect(await screen.findByText(/may be out of date/)).toBeVisible();
  expect(screen.getByText("Home tutoring")).toBeVisible();
  isUp = true;
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(screen.queryByText(/may be out of date/)).toBeNull());
});

test("a failed refresh of a single record warns too", async () => {
  let isUp = true;
  openApp("/customer/bookings/11", "customer", {
    "GET /bookings/11/": () => (isUp ? { data: makeBooking() } : failure(403, "Not now.")),
  });
  await screen.findByRole("heading", { level: 1, name: "Home tutoring" });
  isUp = false;
  await refresh();
  expect(await screen.findByText(/may be out of date/)).toBeVisible();
});

test("turning a page keeps the old rows and blocks the pager until the new ones arrive", async () => {
  let answer: (reply: { data: unknown }) => void = () => undefined;
  const rows = (id: number) => ({ count: 40, next: null, previous: null, results: [makeBooking({ id, service_name: `Job ${id}` })] });
  const { user } = openApp("/customer/bookings", "customer", {
    "GET /bookings/": ({ params }) =>
      params["page"] === 1 ? { data: rows(1) } : new Promise((resolve) => (answer = resolve)),
  });
  await screen.findByText("Job 1");
  await user.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled());
  expect(screen.getByText("Job 1")).toBeVisible();
  act(() => answer({ data: rows(2) }));
  expect(await screen.findByText("Job 2")).toBeVisible();
  expect(screen.getByRole("button", { name: "Previous" })).toBeEnabled();
});

test("a page that was empty for a moment can be opened again", async () => {
  let isGone = false;
  const { user } = openApp("/customer/bookings", "customer", {
    "GET /bookings/": ({ params }) => {
      if (params["page"] !== 1 && isGone) return failure(404, "Invalid page.");
      const id = Number(params["page"]);
      return { data: { count: 40, next: null, previous: null, results: [makeBooking({ id, service_name: `Job ${id}` })] } };
    },
  });
  await user.click(await screen.findByRole("button", { name: "Next" }));
  await screen.findByText("Job 2");
  isGone = true;
  await refresh();
  await screen.findByText("Job 1");
  isGone = false;
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Job 2")).toBeVisible();
});
