import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { failure, page } from "../../test/fakeApi";
import { CATEGORIES, fromNow, makeApplication, makeBooking, makeShift, ZONES } from "../../test/fixtures";
import { openApp } from "../../test/render";

const offered = makeBooking({
  status: "assigned", price_paisa: null, payout_paisa: 68_000, due_paisa: null, paid_paisa: null, address: null,
  student: { id: 7, full_name: "Bibek Rai", phone: null },
});
const kyc = (status: string, note = "") => ({
  "GET /kyc/status/": { data: { status, note, submitted_at: null, reviewed_at: null } },
});

describe("gigs", () => {
  test("home groups gigs by status and nudges unverified students", async () => {
    openApp("/", "student", {
      ...kyc("unsubmitted"),
      "GET /bookings/": ({ params }) => page(params["status"] === "assigned" ? [offered] : []),
    });
    const section = await screen.findByRole("region", { name: "Offered to you" });
    expect(await within(section).findByText("NPR 680")).toBeVisible();
    expect(within(section).getByText("Offered to you", { selector: "span" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Finish verification" })).toBeVisible();
  });

  test("accepts, checks in and checks out", async () => {
    let status: "assigned" | "accepted" | "in_progress" | "completed" = "assigned";
    const gig = () => ({ data: { ...offered, status } });
    const move = (next: typeof status) => () => {
      status = next;
      return gig();
    };
    const { user } = openApp("/student/gigs/11", "student", {
      "GET /bookings/11/": gig,
      "POST /bookings/11/accept/": move("accepted"),
      "POST /bookings/11/check-in/": move("in_progress"),
      "POST /bookings/11/check-out/": move("completed"),
    });
    await user.click(await screen.findByRole("button", { name: "Accept gig" }));
    await user.click(await screen.findByRole("button", { name: "Check in" }));
    await user.click(await screen.findByRole("button", { name: "Check out" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Check out" }));
    expect(await screen.findByRole("button", { name: "Rate this customer" })).toBeVisible();
  });

  test("shows why a check-in was refused", async () => {
    const message = "Check-in opens 30 minutes before the start time.";
    const { user } = openApp("/student/gigs/11", "student", {
      "GET /bookings/11/": { data: { ...offered, status: "accepted" } },
      "POST /bookings/11/check-in/": failure(409, message),
    });
    await user.click(await screen.findByRole("button", { name: "Check in" }));
    expect(await screen.findByText(message)).toBeVisible();
  });

  test("declining returns home", async () => {
    const { user, calls } = openApp("/student/gigs/11", "student", {
      ...kyc("approved"),
      "GET /bookings/11/": { data: offered },
      "GET /bookings/": page([]),
      "POST /bookings/11/decline/": { status: 204 },
    });
    await user.click(await screen.findByRole("button", { name: "Decline" }));
    await user.click(screen.getByRole("button", { name: "Decline gig" }));
    expect(await screen.findByRole("heading", { name: "Your work" })).toBeVisible();
    expect(calls.find((call) => call.key.endsWith("/decline/"))?.body).toEqual({ note: "" });
  });
});

describe("shifts", () => {
  test("filters by area and applies", async () => {
    const shift = makeShift();
    const { user, calls } = openApp("/student/shifts", "student", {
      "GET /catalog/zones/": { data: ZONES },
      "GET /shifts/": page([shift]),
      "GET /shifts/21/": { data: shift },
      "POST /shifts/21/apply/": { status: 201, data: makeApplication() },
      "GET /applications/": page([makeApplication()]),
    });
    await screen.findByRole("option", { name: "Thamel" });
    await user.selectOptions(screen.getByLabelText("Area"), "Thamel");
    await waitFor(() => expect(calls.at(-1)?.params).toEqual({ zone: 2, page: 1 }));
    await user.click(await screen.findByRole("link", { name: "Registration desk" }));
    await user.click(await screen.findByRole("button", { name: "Apply for this shift" }));
    expect(await screen.findByRole("heading", { name: "My applications" })).toBeVisible();
    expect(await screen.findByText("Waiting for a decision")).toBeVisible();
  });

  test("withdraws after confirming", async () => {
    let status: "applied" | "withdrawn" = "applied";
    const { user } = openApp("/student/applications", "student", {
      "GET /applications/": () => page([makeApplication({ status })]),
      "POST /applications/41/withdraw/": () => {
        status = "withdrawn";
        return { data: makeApplication({ status }) };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Withdraw" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Withdraw" }));
    expect(await screen.findByText("Withdrawn")).toBeVisible();
  });

  test("checks in and out of a confirmed shift", async () => {
    let application = makeApplication({ status: "approved" });
    const { user } = openApp("/student/applications", "student", {
      "GET /applications/": () => page([application]),
      "POST /applications/41/check-in/": () => {
        application = { ...application, checked_in_at: fromNow(0) };
        return { data: application };
      },
      "POST /applications/41/check-out/": failure(409, "You can check out 15 minutes before the end."),
    });
    await user.click(await screen.findByRole("button", { name: "Check in" }));
    expect(await screen.findByText("In progress")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Check out" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Check out" }));
    expect(await screen.findByText("You can check out 15 minutes before the end.")).toBeVisible();
  });
});

describe("availability", () => {
  test("adds and removes free time", async () => {
    let slots = [{ id: 1, weekday: 0, start_time: "07:00:00", end_time: "20:00:00" }];
    const { user, calls } = openApp("/student/availability", "student", {
      "GET /profiles/student/availability/": () => ({ data: slots }),
      "POST /profiles/student/availability/": { status: 201, data: {} },
      "DELETE /profiles/student/availability/1/": () => {
        slots = [];
        return { status: 204 };
      },
    });
    await user.selectOptions(await screen.findByLabelText("Day"), "Saturday");
    await user.type(screen.getByLabelText("From"), "10:00");
    await user.type(screen.getByLabelText("Until"), "09:00");
    await user.click(screen.getByRole("button", { name: "Add free time" }));
    expect(await screen.findByText("Must be after the start time.")).toBeVisible();
    await user.clear(screen.getByLabelText("Until"));
    await user.type(screen.getByLabelText("Until"), "12:00");
    await user.click(screen.getByRole("button", { name: "Add free time" }));
    await waitFor(() =>
      expect(calls.find((call) => call.key.startsWith("POST /profiles"))?.body).toEqual({
        weekday: 5, start_time: "10:00", end_time: "12:00",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Remove Monday 07:00 to 20:00" }));
    expect(await screen.findByText("No free time added yet")).toBeVisible();
  });
});

describe("earnings", () => {
  test("shows each payout with how it was paid", async () => {
    const payout = {
      id: 1, title: "Home tutoring", booking: 11, application: null, amount_paisa: 68_050,
      status: "paid", method: "esewa", reference: "TX-1",
      paid_at: "2026-01-03T04:15:00Z", created_at: "2026-01-02T04:15:00Z",
    };
    openApp("/student/earnings", "student", {
      "GET /payouts/": page([payout, { ...payout, id: 2, status: "pending", method: null, reference: "", paid_at: null }]),
    });
    expect(await screen.findByText(/by eSewa, reference TX-1/)).toBeVisible();
    expect(screen.getAllByText("NPR 680.50")).toHaveLength(2);
    expect(screen.getByText("On its way")).toBeVisible();
  });
});

describe("profile", () => {
  const routes = (status: string) => ({
    ...kyc(status),
    "GET /catalog/zones/": { data: ZONES },
    "GET /catalog/categories/": { data: CATEGORIES },
    "GET /profiles/student/": {
      data: {
        date_of_birth: "2004-05-01", college: "TU", bio: "", skills: [4], zones: [],
        verification_status: status, verification_note: "",
      },
    },
  });

  test("saves skills and areas as ids", async () => {
    const { user, calls } = openApp("/profile", "student", {
      ...routes("unsubmitted"),
      "PATCH /profiles/student/": { data: {} },
    });
    await user.click(await screen.findByLabelText("Events"));
    await user.click(screen.getByLabelText("Thamel"));
    const form = screen.getByRole("region", { name: "About you" });
    await user.click(within(form).getByRole("button", { name: "Save" }));
    expect(await within(form).findByText("Saved.")).toBeVisible();
    expect(calls.find((call) => call.key.startsWith("PATCH"))?.body).toEqual({
      date_of_birth: "2004-05-01", college: "TU", bio: "", skills: [4, 5], zones: [2],
    });
  });

  test("a group with a single box still saves a list", async () => {
    const { user, calls } = openApp("/profile", "student", {
      ...routes("unsubmitted"),
      "GET /catalog/categories/": { data: [CATEGORIES[0]] },
      "GET /catalog/zones/": { data: [ZONES[1]] },
      "PATCH /profiles/student/": { data: {} },
    });
    await user.click(await screen.findByLabelText("Thamel"));
    const form = screen.getByRole("region", { name: "About you" });
    await user.click(within(form).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(calls.find((call) => call.key.startsWith("PATCH"))?.body).toMatchObject({ skills: [4], zones: [2] }),
    );
  });

  test("locks what operations checked", async () => {
    openApp("/profile", "student", routes("approved"));
    expect(await screen.findByLabelText("College")).toHaveAttribute("readonly");
    await waitFor(() => expect(screen.getByLabelText("Full name")).toHaveAttribute("readonly"));
  });
});
