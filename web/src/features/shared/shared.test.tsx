import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { failure, page } from "../../test/fakeApi";
import { makeUser, ZONES } from "../../test/fixtures";
import { openApp } from "../../test/render";

const customerProfile = {
  "GET /catalog/zones/": { data: ZONES },
  "GET /profiles/customer/": { data: { default_address: "", default_zone: null } },
};

describe("profile", () => {
  test("renames the person everywhere and saves the usual address", async () => {
    const { user, calls } = openApp("/profile", "customer", {
      ...customerProfile,
      "PATCH /me/": { data: { ...makeUser("customer"), full_name: "Asha Rai" } },
      "PATCH /profiles/customer/": failure(400, "Bad.", { default_zone: ["Unknown area."] }),
    });
    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "Asha Rai");
    await user.click(screen.getAllByRole("button", { name: "Save" })[0] as HTMLElement);
    expect(await screen.findByText("Signed in as Asha Rai")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Save" })[1] as HTMLElement);
    expect(await screen.findByText("Unknown area.")).toBeVisible();
    expect(calls.find((call) => call.key === "PATCH /profiles/customer/")?.body).toEqual({
      default_address: "", default_zone: null,
    });
  });

  test("deleting the account takes two steps and then signs out every tab", async () => {
    let hasOpenWork = true;
    const { user, calls } = openApp("/profile", "customer", {
      ...customerProfile,
      "POST /me/delete/": () => (hasOpenWork ? failure(409, "Finish your open bookings first.") : { status: 204 }),
    });
    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Delete my account" }));
    expect(dialog.getByText("Tick the box to confirm.")).toBeVisible();
    expect(calls.some((call) => call.key === "POST /me/delete/")).toBe(false);

    await user.click(dialog.getByRole("checkbox"));
    await user.click(dialog.getByRole("button", { name: "Delete my account" }));
    expect(await dialog.findByText("Finish your open bookings first.")).toBeVisible();
    hasOpenWork = false;
    const otherTab = new BroadcastChannel("kaamsathi-session-web");
    const heard = new Promise((resolve) => (otherTab.onmessage = ({ data }) => resolve(data)));
    await user.click(dialog.getByRole("button", { name: "Delete my account" }));
    expect(await screen.findByRole("heading", { name: "Which account is yours?" })).toBeVisible();
    expect(calls.find((call) => call.key === "POST /me/delete/")?.body).toEqual({ confirm: true });
    expect(await heard).toBe("signed-out");
    otherTab.close();
  });
});

describe("verification", () => {
  const status = (value: string, note = "") => ({
    "GET /kyc/status/": { data: { status: value, note, submitted_at: "2026-01-03T04:15:00Z", reviewed_at: null } },
  });
  const document = {
    id: 5, doc_type: "citizenship", content_type: "image/png", size: 2048, created_at: "2026-01-03T04:15:00Z",
  };

  test("checks the file before uploading it, then sends it for review", async () => {
    let documents: unknown[] = [];
    const { user, calls } = openApp("/verification", "student", {
      ...status("rejected", "The photo is blurred."),
      "GET /kyc/documents/": () => ({ data: documents }),
      "POST /kyc/documents/": () => {
        documents = [document];
        return { status: 201, data: document };
      },
      "POST /kyc/submit/": failure(409, "Still needed: student id."),
    });
    expect(await screen.findByText(/The photo is blurred/)).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Kind of document"), "Citizenship certificate");
    const input = screen.getByLabelText("File");
    fireEvent.change(input, { target: { files: [new File(["x"], "a.pdf", { type: "application/pdf" })] } });
    await user.click(screen.getByRole("button", { name: "Upload document" }));
    expect(await screen.findByText("Use a JPEG or PNG photo.")).toBeVisible();

    const photo = new File(["x"], "a.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [photo] } });
    await user.click(screen.getByRole("button", { name: "Upload document" }));
    expect(await screen.findByRole("button", { name: "Delete Citizenship certificate" })).toBeVisible();
    const sent = calls.find((call) => call.key === "POST /kyc/documents/")?.body as FormData;
    expect(sent.get("doc_type")).toBe("citizenship");
    expect(sent.get("file")).toBe(photo);

    await user.click(screen.getByRole("button", { name: "Send for review" }));
    expect(await screen.findByText("Still needed: student id.")).toBeVisible();
  });

  test("opens a document through a short-lived link in a separate tab", async () => {
    const { user } = openApp("/verification", "student", {
      ...status("pending"),
      "GET /kyc/documents/": { data: [document] },
      "POST /kyc/documents/5/link/": { data: { url: "http://api.test/api/v1/kyc/files/abc/", expires_in: 60 } },
    });
    await user.click(await screen.findByRole("button", { name: "View Citizenship certificate" }));
    const link = await screen.findByRole("link", { name: /Open Citizenship certificate/ });
    expect(link).toHaveAttribute("href", "http://api.test/api/v1/kyc/files/abc/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await waitFor(() => expect(link).toHaveFocus());
    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Send for review" })).toBeNull();
  });

  test.each(["javascript:alert(1)", "https://evil.example/x", "nonsense"])(
    "refuses to link to %s",
    async (url) => {
      const { user } = openApp("/verification", "student", {
        ...status("pending"),
        "GET /kyc/documents/": { data: [document] },
        "POST /kyc/documents/5/link/": { data: { url, expires_in: 60 } },
      });
      await user.click(await screen.findByRole("button", { name: "View Citizenship certificate" }));
      expect(await screen.findByText("That document link is not valid.")).toBeVisible();
      expect(screen.queryByRole("link", { name: /Open/ })).toBeNull();
    },
  );
});

describe("lists everyone has", () => {
  test("notifications show what is new and can be marked read", async () => {
    let read_at: string | null = null;
    const { user } = openApp("/notifications", "customer", {
      "GET /notifications/": () =>
        page([{ id: 1, title: "Student confirmed", body: "<b>Hi</b>", read_at, created_at: "2026-01-03T04:15:00Z" }]),
      "POST /notifications/read-all/": () => {
        read_at = "2026-01-03T05:00:00Z";
        return { status: 204 };
      },
    });
    // Text from the server is shown as text, never as markup.
    expect(await screen.findByText("<b>Hi</b>")).toBeVisible();
    expect(screen.getAllByText("New")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(screen.queryByText("New")).toBeNull());
  });

  test("disputes show their outcome", async () => {
    openApp("/disputes", "student", {
      "GET /disputes/": page([
        { id: 1, booking: 11, shift: null, reason: "Late", status: "resolved", resolution: "Refunded",
          resolved_at: "2026-01-04T04:15:00Z", created_at: "2026-01-03T04:15:00Z" },
        { id: 2, booking: null, shift: 21, reason: "Early", status: "open", resolution: "",
          resolved_at: null, created_at: "2026-01-03T04:15:00Z" },
      ]),
    });
    expect(await screen.findByText("Refunded")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Shift 21" })).toBeVisible();
    expect(screen.getByText("Being looked into")).toBeVisible();
  });

  test("ratings show the score in words and numbers", async () => {
    openApp("/ratings", "student", {
      "GET /reviews/": page([{ id: 1, booking: 11, rating: 5, comment: "Kind", created_at: "2026-01-03T04:15:00Z" }]),
    });
    expect(await screen.findByText("5 out of 5")).toBeVisible();
  });
});
