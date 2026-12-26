import { act, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { queryClient } from "../api/queryClient";
import { failure, goOffline, keysOf, noAnswer, page } from "../test/fakeApi";
import { openApp } from "../test/render";

const payout = {
  id: 8, title: "Home tutoring", booking: 11, application: null, amount_paisa: 68_000, status: "pending",
  method: null, reference: "", paid_at: null, created_at: "2026-01-03T04:15:00Z",
  student_id: 9, student_name: "Bibek Rai", student_phone: "+9779800000003",
};
const PAY = { name: "Pay Bibek Rai NPR 680" };
const paidKeys = (calls: Parameters<typeof keysOf>[0]) => keysOf(calls).filter((key) => key.endsWith("/pay/"));

async function pay(user: ReturnType<typeof openApp>["user"]) {
  await user.click(await screen.findByRole("button", PAY));
  const dialog = within(screen.getByRole("dialog"));
  await user.selectOptions(dialog.getByLabelText("Method"), "Cash");
  await user.type(dialog.getByLabelText("Reference"), "C-1");
  await user.click(dialog.getByRole("button", { name: "Record as paid" }));
}

test("offline, a payout is refused at once and never sent later", async () => {
  let isUp = true;
  const { user, calls } = openApp("/payouts", {
    "GET /ops/payouts/": () => (isUp ? page([payout]) : noAnswer()),
    "POST /ops/payouts/8/pay/": noAnswer,
  });
  await screen.findByRole("button", PAY);
  isUp = false;
  goOffline();
  await pay(user);
  expect(await within(screen.getByRole("dialog")).findByText(/You are offline/)).toBeVisible();
  expect(paidKeys(calls)).toHaveLength(1);

  isUp = true;
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  await act(() => queryClient.invalidateQueries());
  expect(paidKeys(calls)).toHaveLength(1);
});

test("offline, a screen says so instead of loading for ever", async () => {
  const { user } = openApp("/payouts", { "GET /ops/payouts/": page([]), "GET /ops/disputes/": noAnswer });
  await screen.findByText("No payouts match.");
  goOffline();
  await user.click(screen.getByText("Disputes"));
  expect(await screen.findByText(/You are offline/, {}, { timeout: 8_000 })).toBeVisible();
});

test.each([
  ["a conflict", () => failure(409, "This payout is already paid."), true],
  ["no answer", noAnswer, true],
  ["a validation error", () => failure(400, "Bad.", { reference: ["Already used."] }), false],
])("after %s, the list is refreshed only if it may have changed", async (_name, reply, isRefreshed) => {
  let row: object = payout;
  const { user, calls } = openApp("/payouts", {
    "GET /ops/payouts/": () => page([row]),
    "POST /ops/payouts/8/pay/": () => {
      row = { ...payout, status: "paid", method: "cash", reference: "X-1", paid_at: "2026-01-04T04:15:00Z" };
      return reply();
    },
  });
  await pay(user);
  if (isRefreshed) {
    expect(await screen.findByText(/Cash X-1/)).toBeVisible();
    expect(screen.getByRole("dialog")).toBeVisible();
  } else {
    expect(await screen.findByText("Already used.")).toBeVisible();
    expect(keysOf(calls).filter((key) => key === "GET /ops/payouts/")).toHaveLength(1);
  }
});

test("a paid payout is never shown as unpaid without a warning", async () => {
  let isUp = true;
  const { user } = openApp("/payouts", {
    "GET /ops/payouts/": () => (isUp ? page([payout]) : failure(403, "Not now.")),
    "POST /ops/payouts/8/pay/": () => {
      isUp = false;
      return { data: {} };
    },
  });
  await pay(user);
  expect(await screen.findByText(/may be out of date/)).toBeVisible();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("when paying empties the last page, the first page opens", async () => {
  let isPaid = false;
  const { user } = openApp("/payouts?status=pending&page=2", {
    "GET /ops/payouts/": ({ params }) => {
      if (params["page"] === 1) return page([{ ...payout, id: 1, student_name: "First Page" }], 20);
      return isPaid ? failure(404, "Invalid page.") : page([payout], 21);
    },
    "POST /ops/payouts/8/pay/": () => {
      isPaid = true;
      return { data: {} };
    },
  });
  await pay(user);
  expect(await screen.findByText("First Page")).toBeVisible();
  expect(window.location.search).toBe("?status=pending");
});
