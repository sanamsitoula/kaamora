import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { failure, page } from "../../test/fakeApi";
import { CATEGORIES, fromNow, JOB, makeApplicant, makeShift, ZONES } from "../../test/fixtures";
import { openApp } from "../../test/render";

const catalog = { "GET /catalog/zones/": { data: ZONES }, "GET /catalog/categories/": { data: CATEGORIES } };

describe("jobs", () => {
  test("creates a job with the pay in paisa, then posts a shift in Nepal time", async () => {
    const { user, calls } = openApp("/business/jobs", "business", {
      ...catalog,
      "GET /business/jobs/": page([]),
      "POST /business/jobs/": { status: 201, data: JOB },
      "GET /business/jobs/31/": { data: JOB },
      "POST /business/jobs/31/shifts/": { status: 201, data: makeShift() },
      "GET /business/shifts/21/": { data: makeShift() },
      "GET /business/shifts/21/applications/": { data: [] },
    });
    expect(await screen.findByText("No jobs yet")).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Create job" }));
    await user.type(await screen.findByLabelText("Job title"), "Registration desk");
    await user.type(screen.getByLabelText("About the work"), "Hand out badges.");
    await user.selectOptions(screen.getByLabelText("Kind of work"), "Events");
    await user.selectOptions(screen.getByLabelText("Area"), "Thamel");
    await user.type(screen.getByLabelText("Address"), "Thamel");
    await user.type(screen.getByLabelText("Pay per hour (NPR)"), "abc");
    await user.click(screen.getByRole("button", { name: "Create job" }));
    expect(await screen.findByText(/Enter an amount in rupees/)).toBeVisible();
    await user.clear(screen.getByLabelText("Pay per hour (NPR)"));
    await user.type(screen.getByLabelText("Pay per hour (NPR)"), "200.15");
    await user.click(screen.getByRole("button", { name: "Create job" }));

    await user.type(await screen.findByLabelText("Start"), "2030-01-03T10:00");
    await user.type(screen.getByLabelText("End"), "2030-01-03T09:00");
    await user.clear(screen.getByLabelText("Students needed"));
    await user.type(screen.getByLabelText("Students needed"), "3");
    await user.click(screen.getByRole("button", { name: "Post shift" }));
    expect(await screen.findByText("Must be after the start.")).toBeVisible();
    await user.clear(screen.getByLabelText("End"));
    await user.type(screen.getByLabelText("End"), "2030-01-03T16:00");
    await user.click(screen.getByRole("button", { name: "Post shift" }));

    expect(await screen.findByText("Nobody has applied yet.")).toBeVisible();
    expect(calls.find((call) => call.key === "POST /business/jobs/")?.body).toEqual({
      title: "Registration desk", description: "Hand out badges.", category: 5, zone: 2,
      address: "Thamel", hourly_pay_paisa: 20_015, is_home_visit: false,
    });
    expect(calls.find((call) => call.key.endsWith("/shifts/") && call.key.startsWith("POST"))?.body).toEqual({
      starts_at: "2030-01-03T04:15:00.000Z", ends_at: "2030-01-03T10:15:00.000Z", headcount: 3,
    });
  });

  test("closes a job", async () => {
    let status: "open" | "closed" = "open";
    const { user } = openApp("/business/jobs", "business", {
      "GET /business/jobs/": () => page([{ ...JOB, status }]),
      "GET /business/jobs/31/": () => ({ data: { ...JOB, status } }),
      "POST /business/jobs/31/close/": () => {
        status = "closed";
        return { data: { ...JOB, status } };
      },
    });
    await user.click(await screen.findByRole("link", { name: "Registration desk" }));
    await user.click(await screen.findByRole("button", { name: "Close job" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close job" }));
    expect(await screen.findByText("Closed")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Post shift" })).toBeNull();
  });
});

describe("shifts", () => {
  test("approves one applicant and turns down another", async () => {
    let applicants = [makeApplicant(), makeApplicant({ id: 42, full_name: "Sita Karki" })];
    const decide = (id: number, status: "approved" | "rejected") => () => {
      applicants = applicants.map((row) => (row.id === id ? { ...row, status } : row));
      return { data: applicants[0] };
    };
    const { user } = openApp("/business/shifts", "business", {
      "GET /business/shifts/": page([makeShift()]),
      "GET /business/shifts/21/": { data: makeShift() },
      "GET /business/shifts/21/applications/": () => ({ data: applicants }),
      "POST /business/applications/41/approve/": decide(41, "approved"),
      "POST /business/applications/42/reject/": decide(42, "rejected"),
    });
    await user.click(await screen.findByRole("link", { name: "Registration desk" }));
    await user.click(await screen.findByRole("button", { name: "Approve Bibek Rai" }));
    expect(await screen.findByText("Confirmed")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Turn down Sita Karki" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Turn down" }));
    expect(await screen.findByText("Not selected")).toBeVisible();
  });

  test("a finished shift can be closed, showing the server's totals", async () => {
    const finished = makeShift({ starts_at: fromNow(-8), ends_at: fromNow(-2) });
    let shift = finished;
    const { user, calls } = openApp("/business/shifts/21", "business", {
      "GET /business/shifts/21/": () => ({ data: shift }),
      "GET /business/shifts/21/applications/": { data: [makeApplicant({ status: "approved", phone: "+9779800000003" })] },
      "POST /business/applications/41/no-show/": { data: {} },
      "POST /business/shifts/21/close/": () => {
        shift = {
          ...finished, status: "closed", wages_paisa: 120_000, commission_paisa: 18_000, total_due_paisa: 138_000,
        };
        return { data: shift };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Mark Bibek Rai as a no-show" }));
    await user.click(screen.getByRole("button", { name: "Mark no-show" }));
    await waitFor(() => expect(calls.map((c) => c.key)).toContain("POST /business/applications/41/no-show/"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: "Cancel shift" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Close and settle" }));
    await user.click(screen.getByRole("button", { name: "Close shift" }));
    expect(await screen.findByText("NPR 1,380")).toBeVisible();
    expect(screen.getByText("NPR 180")).toBeVisible();
  });

  test("an upcoming shift can be cancelled, and a refusal is explained", async () => {
    const { user } = openApp("/business/shifts/21", "business", {
      "GET /business/shifts/21/": { data: makeShift() },
      "GET /business/shifts/21/applications/": failure(500, "Broken."),
      "POST /business/shifts/21/cancel/": failure(409, "A student has already checked in."),
    });
    await user.click(await screen.findByRole("button", { name: "Cancel shift" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel shift" }));
    expect(await screen.findByText("A student has already checked in.")).toBeVisible();
  });
});

test("saves the business profile", async () => {
  const { user, calls } = openApp("/profile", "business", {
    "GET /kyc/status/": { data: { status: "unsubmitted", note: "", submitted_at: null, reviewed_at: null } },
    "GET /profiles/business/": {
      data: {
        business_name: "", registration_number: "", address: "",
        verification_status: "unsubmitted", verification_note: "",
      },
    },
    "PATCH /profiles/business/": { data: {} },
  });
  await user.type(await screen.findByLabelText("Business name"), "Himal Events");
  const form = screen.getByRole("region", { name: "Your business" });
  await user.click(within(form).getByRole("button", { name: "Save" }));
  expect(await within(form).findByText("Saved.")).toBeVisible();
  expect(calls.find((call) => call.key.startsWith("PATCH"))?.body).toMatchObject({ business_name: "Himal Events" });
});
