import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import type { Call } from "../test/fakeApi";
import { page } from "../test/fakeApi";
import { CATEGORIES, SERVICE, STAFF, ZONES } from "../test/fixtures";
import { openApp } from "../test/render";

const bodyOf = (calls: Call[], key: string) => calls.findLast((call) => call.key === key)?.body;
const dialog = () => within(screen.getByRole("dialog"));

test("resolves a dispute with an outcome", async () => {
  const dispute = {
    id: 2, booking: null, shift: 21, reason: "Nobody came", status: "open", resolution: "", resolved_at: null,
    created_at: "2026-01-03T04:15:00Z", raised_by_name: "Nima Lama", raised_by_phone: "+9779800000004", raised_by_role: "business",
  };
  const { user, calls } = openApp("/disputes", {
    "GET /ops/disputes/": page([dispute, { ...dispute, id: 3, booking: 11, shift: null, status: "resolved", resolution: "Refunded" }]),
    "POST /ops/disputes/2/resolve/": { data: dispute },
  });
  expect(await screen.findByText("Refunded")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Resolve dispute 2" }));
  await user.type(dialog().getByLabelText("Outcome"), "Paid in full");
  await user.click(dialog().getByRole("button", { name: "Resolve dispute" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(bodyOf(calls, "POST /ops/disputes/2/resolve/")).toEqual({ resolution: "Paid in full" });
});

test("searches users, suspends one with a reason, and leaves staff alone", async () => {
  const person = { ...STAFF, id: 7, full_name: "Asha Shrestha", role: "customer", is_staff: false, is_active: true, last_login: null };
  const { user, calls } = openApp("/users", {
    "GET /ops/users/": page([person, { ...person, id: 8, full_name: "Old User", is_active: false }, { ...STAFF, is_active: true, last_login: "2026-01-03T04:15:00Z" }]),
    "POST /ops/users/7/active/": { data: person },
  });
  await user.type(await screen.findByLabelText("Name or mobile number"), " Asha {Enter}");
  await waitFor(() => expect(calls.at(-1)?.params).toEqual({ search: "Asha", page: 1 }));
  expect(await screen.findByText("Managed separately")).toBeVisible();
  expect(screen.getByRole("button", { name: "Restore Old User" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Suspend Asha Shrestha" }));
  await user.type(dialog().getByLabelText("Reason"), "Fraud report");
  await user.click(dialog().getByRole("button", { name: "Suspend account" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(bodyOf(calls, "POST /ops/users/7/active/")).toEqual({ is_active: false, reason: "Fraud report" });
});

describe("catalog", () => {
  const lists = {
    "GET /ops/services/": page([SERVICE]),
    "GET /ops/categories/": page(CATEGORIES),
    "GET /ops/zones/": page(ZONES),
  };

  test("adds a service with an exact price", async () => {
    const { user, calls } = openApp("/catalog", { ...lists, "POST /ops/services/": { status: 201, data: SERVICE } });
    await user.click(await screen.findByRole("button", { name: "Add service" }));
    await user.type(await dialog().findByLabelText("Name"), "Gardening");
    await user.selectOptions(dialog().getByLabelText("Category"), "Events");
    await user.type(dialog().getByLabelText("Price an hour (NPR)"), "350.35");
    await user.clear(dialog().getByLabelText("Shortest booking (minutes)"));
    await user.type(dialog().getByLabelText("Shortest booking (minutes)"), "45");
    await user.click(dialog().getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Use steps of 30 minutes.")).toBeVisible();
    await user.clear(dialog().getByLabelText("Shortest booking (minutes)"));
    await user.type(dialog().getByLabelText("Shortest booking (minutes)"), "90");
    await user.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bodyOf(calls, "POST /ops/services/")).toEqual({
      category: 5, name: "Gardening", description: "", hourly_rate_paisa: 35_035,
      min_duration_minutes: 90, is_home_visit: false, is_active: true,
    });
  });

  test("edits a service, retires an area and adds a category", async () => {
    const { user, calls } = openApp("/catalog", {
      ...lists,
      "PATCH /ops/services/3/": { data: SERVICE },
      "PATCH /ops/zones/2/": { data: ZONES[1] },
      "POST /ops/categories/": { status: 201, data: CATEGORIES[0] },
    });
    await user.click(await screen.findByRole("button", { name: "Edit Home tutoring" }));
    expect(await dialog().findByLabelText("Price an hour (NPR)")).toHaveValue("400");
    await user.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(bodyOf(calls, "PATCH /ops/services/3/")).toMatchObject({ hourly_rate_paisa: 40_000 }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(await screen.findByRole("button", { name: "Edit Thamel" }));
    await user.click(dialog().getByLabelText("In use"));
    await user.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(bodyOf(calls, "PATCH /ops/zones/2/")).toEqual({ name: "Thamel", is_active: false }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Add category" }));
    await user.type(dialog().getByLabelText("Name"), "Repairs");
    await user.click(dialog().getByRole("button", { name: "Save" }));
    await waitFor(() => expect(bodyOf(calls, "POST /ops/categories/")).toEqual({ name: "Repairs", is_active: true }));
  });
});

test("saves settings as paisa and basis points", async () => {
  const config = { min_hourly_wage_paisa: 10_150, commission_bps: 1_500, updated_at: "2026-01-03T04:15:00Z" };
  const { user, calls } = openApp("/settings", { "GET /ops/config/": { data: config }, "PATCH /ops/config/": { data: config } });
  const commission = await screen.findByLabelText("Commission (%)");
  expect(commission).toHaveValue("15");
  expect(screen.getByLabelText("Minimum pay per hour (NPR)")).toHaveValue("101.50");
  await user.clear(commission);
  await user.type(commission, "50.01");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(/percentage from 0 to 50/)).toBeVisible();
  await user.clear(commission);
  await user.type(commission, "12.35");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Saved.")).toBeVisible();
  expect(bodyOf(calls, "PATCH /ops/config/")).toEqual({ min_hourly_wage_paisa: 10_150, commission_bps: 1_235 });
});

test("the audit log shows details as text", async () => {
  openApp("/audit", {
    "GET /ops/audit-log/": page([
      { id: 1, actor_name: "Operations", action: "payout.pay", target_type: "payout", target_id: "8", data: { amount: 68_000, before: { price: 1 }, note: "<i>x</i>" }, created_at: "2026-01-03T04:15:00Z" },
      { id: 2, actor_name: "", action: "shift.close", target_type: "shift", target_id: "21", data: null, created_at: "2026-01-03T04:15:00Z" },
    ]),
  });
  expect(await screen.findByText("payout.pay")).toBeVisible();
  expect(screen.getByText(/<i>x<\/i>/)).toBeVisible();
  expect(screen.getByText(/"price":1/)).toBeVisible();
  expect(screen.getByRole("cell", { name: "System" })).toBeVisible();
});
