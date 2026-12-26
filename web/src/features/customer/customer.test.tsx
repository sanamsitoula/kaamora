import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { failure, page } from "../../test/fakeApi";
import { fromNow, makeBooking, SERVICE, ZONES } from "../../test/fixtures";
import { openApp } from "../../test/render";

const catalog = {
  "GET /catalog/services/": { data: [SERVICE] },
  "GET /catalog/zones/": { data: ZONES },
  "GET /profiles/customer/": { data: { default_address: "Shantinagar", default_zone: 1 } },
  "POST /bookings/quote/": { data: { price_paisa: 43_210 } },
};

describe("booking a service", () => {
  test("shows the server's price, sends Nepal time and reuses the key on retry", async () => {
    let attempts = 0;
    const { user, calls } = openApp("/customer/services", "customer", {
      ...catalog,
      "POST /bookings/": () => {
        attempts += 1;
        return attempts === 1 ? { status: 503 } : { status: 201, data: makeBooking() };
      },
      "GET /bookings/11/": { data: makeBooking() },
    });
    await user.click(await screen.findByRole("link", { name: "Home tutoring" }));
    expect(await screen.findByText("NPR 432.10")).toBeVisible();
    expect(screen.getByLabelText("Address")).toHaveValue("Shantinagar");

    await user.click(screen.getByRole("button", { name: "Request booking" }));
    expect(await screen.findByText("Choose a date and time.")).toBeVisible();
    await user.type(screen.getByLabelText("Start"), "2030-01-03T10:00");
    await user.click(screen.getByRole("button", { name: "Request booking" }));
    expect(await screen.findByText(/our side/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Request booking" }));

    // The form and the booking share a heading, so wait for the form to go.
    await waitFor(() => expect(screen.queryByRole("button", { name: "Request booking" })).toBeNull());
    expect(window.location.pathname).toBe("/customer/bookings/11");
    expect(await screen.findByRole("heading", { level: 1, name: "Home tutoring" })).toBeVisible();
    const sent = calls.filter((call) => call.key === "POST /bookings/");
    expect(sent[0]?.body).toEqual({
      service: 3, duration_minutes: 60, starts_at: "2030-01-03T04:15:00.000Z",
      zone: 1, address: "Shantinagar", notes: "",
    });
    const keys = sent.map((call) => call.headers["Idempotency-Key"]);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
  });

  test("the open form keeps its key when details change, and field errors sit beside the field", async () => {
    const { user, calls } = openApp("/customer/services/3", "customer", {
      ...catalog,
      "POST /bookings/": failure(400, "Too far ahead.", { starts_at: ["Choose a time in the next 90 days."] }),
    });
    await user.type(await screen.findByLabelText("Start"), "2030-01-03T10:00");
    await waitFor(() => expect(screen.getByRole("button", { name: "Request booking" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Request booking" }));
    expect(await screen.findByText("Choose a time in the next 90 days.")).toBeVisible();
    await user.type(screen.getByLabelText(/Notes for the student/), "Ring twice");
    await user.click(screen.getByRole("button", { name: "Request booking" }));
    await waitFor(() => {
      const keys = calls.filter((c) => c.key === "POST /bookings/").map((c) => c.headers["Idempotency-Key"]);
      expect(keys).toHaveLength(2);
      expect(new Set(keys).size).toBe(1);
    });
  });

  test("a reused key with other details points to the bookings list", async () => {
    const { user } = openApp("/customer/services/3", "customer", {
      ...catalog,
      "POST /bookings/": failure(409, "Your earlier request went through.", {}, "idempotency_key_reused"),
    });
    await user.type(await screen.findByLabelText("Start"), "2030-01-03T10:00");
    await waitFor(() => expect(screen.getByRole("button", { name: "Request booking" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Request booking" }));
    expect(await screen.findByRole("link", { name: "See your bookings" })).toHaveAttribute("href", "/customer/bookings");
  });

  test("any other conflict shows its message without the link", async () => {
    const { user } = openApp("/customer/services/3", "customer", {
      ...catalog,
      "POST /bookings/": failure(409, "This service is unavailable.", {}, "conflict"),
    });
    await user.type(await screen.findByLabelText("Start"), "2030-01-03T10:00");
    await waitFor(() => expect(screen.getByRole("button", { name: "Request booking" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Request booking" }));
    expect(await screen.findByText("This service is unavailable.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "See your bookings" })).toBeNull();
  });

  test("a refused quote explains itself and blocks booking", async () => {
    openApp("/customer/services/3", "customer", {
      ...catalog,
      "POST /bookings/quote/": failure(409, "This service is unavailable."),
    });
    expect(await screen.findByText("This service is unavailable.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Request booking" })).toBeDisabled();
  });

  test("an unknown service is not found", async () => {
    openApp("/customer/services/99", "customer", catalog);
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

describe("bookings", () => {
  test("lists tickets and moves between pages", async () => {
    const { user, calls } = openApp("/customer/bookings", "customer", {
      "GET /bookings/": page([makeBooking()], 25),
    });
    expect(await screen.findByText("Finding a student", { selector: "span" })).toBeVisible();
    expect(screen.getByText("NPR 800")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Page 2 of 2")).toBeVisible();
    expect(calls.at(-1)?.params).toMatchObject({ page: 2 });
    await user.selectOptions(screen.getByLabelText("Show"), "cancelled");
    await waitFor(() => expect(calls.at(-1)?.params).toEqual({ status: "cancelled", page: 1 }));
  });

  test("a failed list can be retried", async () => {
    let isUp = false;
    const { user } = openApp("/customer/bookings", "customer", {
      "GET /bookings/": () => (isUp ? page([]) : failure(403, "Not allowed.")),
    });
    expect(await screen.findByText("Not allowed.")).toBeVisible();
    isUp = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No bookings yet")).toBeVisible();
  });

  test("a page past the end leads back to the first", async () => {
    openApp("/customer/bookings?page=9", "customer", {
      "GET /bookings/": ({ params }) => (params["page"] === 9 ? failure(404, "Invalid page.") : page([makeBooking()])),
    });
    expect(await screen.findByText("Home tutoring")).toBeVisible();
    expect(window.location.search).toBe("");
  });

  test("cancelling asks first, sends the reason and refreshes the booking", async () => {
    let status: "requested" | "cancelled" = "requested";
    const { user, calls } = openApp("/customer/bookings/11", "customer", {
      "GET /bookings/11/": () => ({ data: makeBooking({ status }) }),
      "POST /bookings/11/cancel/": () => {
        status = "cancelled";
        return { data: makeBooking({ status }) };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Cancel booking" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this booking?" });
    await user.type(within(dialog).getByLabelText(/Reason/), "Plans changed");
    await user.click(within(dialog).getByRole("button", { name: "Cancel booking" }));
    expect(await screen.findByText("Cancelled")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.find((call) => call.key.endsWith("/cancel/"))?.body).toEqual({ note: "Plans changed" });
  });

  test("after the start time a dispute is offered instead of cancelling", async () => {
    openApp("/customer/bookings/11", "customer", {
      "GET /bookings/11/": {
        data: makeBooking({
          status: "accepted", starts_at: fromNow(-1),
          student: { id: 9, full_name: "Bibek Rai", phone: "+9779800000003" },
        }),
      },
    });
    expect(await screen.findByRole("link", { name: "+9779800000003" })).toHaveAttribute("href", "tel:+9779800000003");
    expect(screen.queryByRole("button", { name: "Cancel booking" })).toBeNull();
    expect(screen.getByRole("button", { name: "Report a problem" })).toBeVisible();
  });

  test("a late request nobody accepted can still be cancelled", async () => {
    openApp("/customer/bookings/11", "customer", {
      "GET /bookings/11/": { data: makeBooking({ status: "assigned", starts_at: fromNow(-1) }) },
    });
    expect(await screen.findByRole("button", { name: "Cancel booking" })).toBeVisible();
  });

  test("a completed booking can be rated and disputed", async () => {
    const { user, calls } = openApp("/customer/bookings/11", "customer", {
      "GET /bookings/11/": { data: makeBooking({ status: "completed" }) },
      "POST /reviews/": { status: 201, data: {} },
      "POST /disputes/": failure(409, "You already have an open dispute about this."),
    });
    await user.click(await screen.findByRole("button", { name: "Rate this booking" }));
    await user.click(screen.getByRole("button", { name: "Send rating" }));
    expect(screen.getByText("Choose a rating.")).toBeVisible();
    await user.click(screen.getByLabelText("4, good"));
    await user.click(screen.getByRole("button", { name: "Send rating" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(calls.find((call) => call.key === "POST /reviews/")?.body).toEqual({ booking: 11, rating: 4, comment: "" });

    await user.click(screen.getByRole("button", { name: "Report a problem" }));
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(screen.getByText("Write a short note first.")).toBeVisible();
    await user.type(screen.getByLabelText("What went wrong?"), "Left early");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText("You already have an open dispute about this.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Go back" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
