import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import type { Call } from "../test/fakeApi";
import { failure, page } from "../test/fakeApi";
import { fromNow, makeApplicant, makeBooking, makeShift } from "../test/fixtures";
import { openApp } from "../test/render";

const bodyOf = (calls: Call[], key: string) => calls.findLast((call) => call.key === key)?.body;
const dialog = () => within(screen.getAllByRole("dialog").at(-1) as HTMLElement);

describe("overview", () => {
  test("shows the counts, the money and what does not balance", async () => {
    openApp("/", {
      "GET /ops/reports/summary/": {
        data: {
          pending_kyc: 4, unassigned_bookings: 2, active_bookings: 9, completed_bookings: 30,
          open_shifts: 5, pending_payouts: 6, open_disputes: 1,
        },
      },
      "GET /ops/reports/reconciliation/": {
        data: {
          billed_paisa: 100_050, received_paisa: 1, receivable_paisa: 2, refunds_owed_paisa: 3, prepaid_paisa: 4,
          commission_paisa: 5, payouts_paid_paisa: 6, payouts_pending_paisa: 7, cash_held_paisa: -800,
          is_balanced: false, exceptions: [{ subject: "booking", id: 11, problem: "Payout differs." }, { subject: "shift", id: 21, problem: "Odd." }],
        },
      },
    });
    expect(await screen.findByRole("link", { name: /Bookings without a student\s*2/ })).toHaveAttribute("href", "/bookings?status=requested");
    expect(await screen.findByText("NPR 1,000.50")).toBeVisible();
    expect(screen.getByText("-NPR 8")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("do not balance");
    expect(screen.getByRole("link", { name: "Booking 11" })).toHaveAttribute("href", "/bookings/11");
  });
});

describe("verification", () => {
  const submission = {
    status: "pending", note: "", submitted_at: "2026-01-03T04:15:00Z", reviewed_at: null, user_id: 9,
    phone: "+9779800000003", full_name: "Bibek Rai", role: "student", date_of_birth: "2004-05-01", age: 21,
    college: "TU", business_name: "", registration_number: "",
    documents: [{ id: 5, doc_type: "citizenship", content_type: "image/png", size: 10, created_at: "2026-01-03T04:15:00Z" }],
  };

  test("opens a document safely and rejects with a reason", async () => {
    let queue = [submission];
    const { user, calls } = openApp("/kyc", {
      "GET /ops/kyc/": () => ({ data: queue }),
      "POST /ops/kyc/documents/5/link/": { data: { url: "http://api.test/files/x/", expires_in: 60 } },
      "POST /ops/kyc/9/reject/": () => {
        queue = [];
        return { data: submission };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Review Bibek Rai" }));
    expect(calls.find((call) => call.key === "GET /ops/kyc/")?.params).toEqual({ status: "pending" });
    await user.click(dialog().getByRole("button", { name: "View Citizenship certificate" }));
    const link = await screen.findByRole("link", { name: /Open Citizenship certificate/ });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    await user.click(dialog().getByRole("button", { name: "Reject" }));
    await user.click(dialog().getByRole("button", { name: "Reject account" }));
    expect(screen.getByText("Write a short note first.")).toBeVisible();
    await user.type(dialog().getByLabelText("Reason"), "Photo is blurred");
    await user.click(dialog().getByRole("button", { name: "Reject account" }));
    expect(await screen.findByText("No submissions with this status.")).toBeVisible();
    expect(bodyOf(calls, "POST /ops/kyc/9/reject/")).toEqual({ note: "Photo is blurred" });
  });

  test("approves", async () => {
    const { user, calls } = openApp("/kyc", {
      "GET /ops/kyc/": { data: [submission] },
      "POST /ops/kyc/9/approve/": { data: submission },
    });
    await user.click(await screen.findByRole("button", { name: "Review Bibek Rai" }));
    await user.click(dialog().getByRole("button", { name: "Approve" }));
    await user.click(dialog().getByRole("button", { name: "Approve account" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(calls.map((call) => call.key)).toContain("POST /ops/kyc/9/approve/");
  });
});

describe("bookings", () => {
  test("filters the list and offers a booking to a candidate", async () => {
    let booking = makeBooking();
    const { user, calls } = openApp("/bookings", {
      "GET /ops/bookings/": page([booking]),
      "GET /ops/bookings/11/": () => ({ data: booking }),
      "GET /ops/bookings/11/candidates/": {
        data: [{ id: 9, full_name: "Bibek Rai", phone: "+9779800000003", serves_zone: true, has_skill: true, is_available: false }],
      },
      "POST /ops/bookings/11/assign/": () => {
        booking = makeBooking({ status: "assigned", student: { id: 9, full_name: "Bibek Rai", phone: "+9779800000003" } });
        return { data: booking };
      },
    });
    await user.selectOptions(await screen.findByLabelText("Status"), "requested");
    await waitFor(() => expect(calls.at(-1)?.params).toEqual({ status: "requested", page: 1 }));
    await user.click(await screen.findByRole("link", { name: "11" }));
    await user.click(await screen.findByRole("button", { name: "Offer to Bibek Rai" }));
    expect(await screen.findByText("Waiting for student", { selector: "span" })).toBeVisible();
    expect(bodyOf(calls, "POST /ops/bookings/11/assign/")).toEqual({ student: 9 });
    expect(screen.getByRole("button", { name: "Unassign student" })).toBeVisible();
  });

  test("work in progress can be completed or settled, not cancelled", async () => {
    const booking = makeBooking({ status: "in_progress", payout_paisa: 68_000 });
    const { user, calls } = openApp("/bookings/11", {
      "GET /ops/bookings/11/": { data: booking },
      "POST /ops/bookings/11/settle/": { data: booking },
      "POST /ops/bookings/11/complete/": failure(409, "Too early."),
    });
    await user.click(await screen.findByRole("button", { name: "Settle at another amount" }));
    expect(screen.queryByRole("button", { name: "Cancel booking" })).toBeNull();
    const price = dialog().getByLabelText("Customer pays (NPR)");
    expect(price).toHaveValue("800");
    await user.clear(price);
    await user.type(price, "400.10");
    await user.clear(dialog().getByLabelText("Student receives (NPR)"));
    await user.type(dialog().getByLabelText("Student receives (NPR)"), "0");
    await user.type(dialog().getByLabelText("Reason"), "Half done");
    await user.click(dialog().getByRole("button", { name: "Settle booking" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bodyOf(calls, "POST /ops/bookings/11/settle/")).toEqual({ price_paisa: 40_010, payout_paisa: 0, note: "Half done" });

    await user.click(screen.getByRole("button", { name: "Complete" }));
    await user.click(dialog().getByRole("button", { name: "Complete booking" }));
    expect(await screen.findByText("Too early.")).toBeVisible();
  });

  test.each([
    ["Unassign student", "unassign"],
    ["Cancel booking", "cancel"],
  ])("%s asks first and sends the note", async (label, action) => {
    const booking = makeBooking({ status: "accepted" });
    const { user, calls } = openApp("/bookings/11", {
      "GET /ops/bookings/11/": { data: booking },
      [`POST /ops/bookings/11/${action}/`]: { data: booking },
    });
    await user.click(await screen.findByRole("button", { name: label }));
    await user.type(dialog().getByLabelText(/Note/), "Asked by phone");
    await user.click(dialog().getByRole("button", { name: label }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bodyOf(calls, `POST /ops/bookings/11/${action}/`)).toEqual({ note: "Asked by phone" });
  });
});

describe("shifts", () => {
  test("closes a finished shift, corrects a student's time and records the payment", async () => {
    let shift = makeShift({ starts_at: fromNow(-8), ends_at: fromNow(-2) });
    const { user, calls } = openApp("/shifts", {
      "GET /ops/shifts/": () => page([shift]),
      "GET /ops/shifts/21/applications/": { data: [makeApplicant({ status: "approved", checked_in_at: fromNow(-8) })] },
      "POST /ops/applications/41/attendance/": { data: {} },
      "POST /ops/shifts/21/close/": () => {
        shift = { ...shift, status: "closed", total_due_paisa: 138_000 };
        return { data: shift };
      },
      "POST /ops/payments/": { status: 201, data: {} },
    });
    await user.click(await screen.findByRole("button", { name: "Manage shift 21" }));
    await user.click(await screen.findByRole("button", { name: "Correct time for Bibek Rai" }));
    await user.type(dialog().getByLabelText("Minutes to pay"), "1.5");
    await user.type(dialog().getByLabelText("Reason"), "Left early");
    await user.click(dialog().getByRole("button", { name: "Save time" }));
    expect(await screen.findByText(/Enter whole minutes/)).toBeVisible();
    await user.clear(dialog().getByLabelText("Minutes to pay"));
    await user.type(dialog().getByLabelText("Minutes to pay"), "90");
    await user.click(dialog().getByRole("button", { name: "Save time" }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(bodyOf(calls, "POST /ops/applications/41/attendance/")).toEqual({ paid_minutes: 90, note: "Left early" });

    await user.click(dialog().getByRole("button", { name: "Close shift" }));
    await user.click(dialog().getByRole("button", { name: "Close shift" }));
    await user.click(await screen.findByRole("button", { name: "Record payment or refund" }));
    await user.selectOptions(dialog().getByLabelText("Method"), "Bank transfer");
    await user.type(dialog().getByLabelText("Amount (NPR)"), "1,380");
    await user.type(dialog().getByLabelText("Reference"), "B-1");
    await user.click(dialog().getByRole("button", { name: "Record entry" }));
    await waitFor(() =>
      expect(bodyOf(calls, "POST /ops/payments/")).toEqual({
        kind: "payment", method: "bank", amount_paisa: 138_000, reference: "B-1", note: "", shift: 21,
      }),
    );
  });

  test("a student whose place was cancelled can still be corrected, and a filter closes the dialog", async () => {
    const shift = makeShift({ starts_at: fromNow(-8), ends_at: fromNow(-2) });
    openApp("/shifts", {
      "GET /ops/shifts/": page([shift]),
      "GET /ops/shifts/21/applications/": { data: [makeApplicant({ status: "cancelled" })] },
    });
    (await screen.findByRole("button", { name: "Manage shift 21" })).click();
    expect(await screen.findByRole("button", { name: "Correct time for Bibek Rai" })).toBeVisible();
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "open" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.change(await screen.findByLabelText("Status"), { target: { value: "closed" } });
    expect(await screen.findByRole("button", { name: "Manage shift 21" })).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("cancels an upcoming shift", async () => {
    const { user } = openApp("/shifts", {
      "GET /ops/shifts/": page([makeShift()]),
      "GET /ops/shifts/21/applications/": { data: [] },
      "POST /ops/shifts/21/cancel/": failure(409, "A student has already checked in."),
    });
    await user.click(await screen.findByRole("button", { name: "Manage shift 21" }));
    await user.click(dialog().getByRole("button", { name: "Cancel shift" }));
    await user.click(dialog().getByRole("button", { name: "Cancel shift" }));
    expect(await screen.findByText("A student has already checked in.")).toBeVisible();
  });
});

describe("money", () => {
  const payment = {
    id: 3, booking: 11, shift: null, kind: "payment", method: "cash", amount_paisa: 80_000,
    reference: "R-1", note: "", reverses: null, created_at: "2026-01-03T04:15:00Z",
  };

  test("records a refund for a booking and shows the API's refusal beside the field", async () => {
    const { user, calls } = openApp("/payments", {
      "GET /ops/payments/": page([]),
      "POST /ops/payments/": failure(400, "Bad.", { reference: ["Already used."] }),
    });
    await user.click(await screen.findByRole("button", { name: "Record payment or refund" }));
    await user.click(dialog().getByRole("button", { name: "Record entry" }));
    expect(await screen.findByText("Enter its number.")).toBeVisible();
    await user.type(dialog().getByLabelText("Number"), "11");
    await user.selectOptions(dialog().getByLabelText("Kind"), "Refund");
    await user.selectOptions(dialog().getByLabelText("Method"), "eSewa");
    await user.type(dialog().getByLabelText("Amount (NPR)"), "19.99");
    await user.type(dialog().getByLabelText("Reference"), "R-1");
    await user.click(dialog().getByRole("button", { name: "Record entry" }));
    expect(await screen.findByText("Already used.")).toBeVisible();
    expect(bodyOf(calls, "POST /ops/payments/")).toEqual({
      kind: "refund", method: "esewa", amount_paisa: 1_999, reference: "R-1", note: "", booking: 11,
    });
  });

  test("reverses a wrong entry; reversals themselves cannot be reversed", async () => {
    const { user, calls } = openApp("/payments", {
      "GET /ops/payments/": page([payment, { ...payment, id: 4, kind: "reversal", reverses: 2, note: "Typo" }, { ...payment, id: 2 }, { ...payment, id: 5, kind: "refund" }]),
      "POST /ops/payments/3/reverse/": { status: 201, data: {} },
    });
    expect(await screen.findByText(/Reverses entry 2/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Reverse entry 4" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reverse entry 2" })).toBeNull();
    expect(screen.getByRole("button", { name: "Reverse entry 5" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reverse entry 3" }));
    await user.type(dialog().getByLabelText("Reason"), "Wrong booking");
    await user.click(dialog().getByRole("button", { name: "Reverse entry" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bodyOf(calls, "POST /ops/payments/3/reverse/")).toEqual({ note: "Wrong booking" });
  });

  test("pays a payout", async () => {
    const payout = {
      id: 8, title: "Home tutoring", booking: 11, application: null, amount_paisa: 68_000, status: "pending",
      method: null, reference: "", paid_at: null, created_at: "2026-01-03T04:15:00Z",
      student_id: 9, student_name: "Bibek Rai", student_phone: "+9779800000003",
    };
    const { user, calls } = openApp("/payouts?status=pending", {
      "GET /ops/payouts/": page([payout, { ...payout, id: 9, booking: null, application: 41, status: "paid", method: "bank", reference: "T-9", paid_at: "2026-01-04T04:15:00Z" }]),
      "POST /ops/payouts/8/pay/": failure(409, "An open dispute is holding this payout."),
    });
    expect(await screen.findByText(/Bank transfer T-9/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Pay Bibek Rai NPR 680" }));
    await user.selectOptions(dialog().getByLabelText("Method"), "Khalti");
    await user.type(dialog().getByLabelText("Reference"), "K-1");
    await user.click(dialog().getByRole("button", { name: "Record as paid" }));
    expect(await screen.findByText("An open dispute is holding this payout.")).toBeVisible();
    expect(bodyOf(calls, "POST /ops/payouts/8/pay/")).toEqual({ method: "khalti", reference: "K-1" });
  });
});
