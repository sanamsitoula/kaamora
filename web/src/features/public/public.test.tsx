import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import type { SelfServiceRole } from "../../api/types";
import { page } from "../../test/fakeApi";
import { makeBooking, makeUser } from "../../test/fixtures";
import { openApp } from "../../test/render";
import { matching } from "./HelpPage";
import { exampleStart } from "./JobWalkthrough";
import { QUESTIONS } from "./questions";

const service = {
  id: 7, category: 1, category_name: "Tutoring", name: "Maths tutoring", description: "",
  hourly_rate_paisa: 40_000, min_duration_minutes: 60, is_home_visit: true, is_active: true,
};
const catalog = {
  "GET /catalog/services/": { data: [service] },
  "GET /catalog/zones/": { data: [{ id: 1, name: "Baneshwor", is_active: true }] },
};
const codeSent = { status: 202, data: { message: "Code sent.", expires_in: 300 } };

describe("public pages", () => {
  test.each([
    ["/", "Local work, done by verified students"],
    ["/services", "Services and prices"],
    ["/for-customers", "Get help at home from a verified student"],
    ["/for-students", "Paid work that fits around your classes"],
    ["/for-businesses", "Fill your next shift with verified students"],
    ["/how-it-works", "How KaamSathi works"],
    ["/safety", "What we check, and what you should do"],
    ["/help", "Help"],
    ["/about", "A work companion for students in Nepal"],
    ["/contact", "Contact us"],
    ["/terms", "Terms of use"],
    ["/privacy", "How we use your information"],
    ["/delete-account", "Delete your account"],
    ["/sign-in", "Which account is yours?"],
    ["/no/such/page", "Page not found"],
  ])("%s opens without signing in", async (path, heading) => {
    openApp(path, null, catalog);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(window.location.pathname).toBe(path);
    expect(document.title).toMatch(/\| KaamSathi$/);
  });

  test("every link in the footer leads to a real page", async () => {
    const { user } = openApp("/", null, catalog);
    const footer = () => within(screen.getByRole("navigation", { name: "All pages" }));
    const names = footer().getAllByRole("link").map((link) => link.textContent);
    expect(names.length).toBeGreaterThan(12);
    for (const name of names) {
      await user.click(footer().getByRole("link", { name }));
      expect(screen.queryByRole("heading", { name: "Page not found" })).toBeNull();
      expect(screen.getByRole("main")).toHaveFocus();
    }
  });

  test("the home page works while the API is down", async () => {
    openApp("/", null, {
      "POST /auth/refresh/": { status: 503 },
      "GET /catalog/services/": { status: 403 },
      "GET /catalog/zones/": { status: 403 },
    });
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Local work");
    expect((await screen.findAllByRole("button", { name: "Try again" })).length).toBeGreaterThan(0);
  });

  test("prices come from the API, and a service leads to customer sign-in", async () => {
    const { user } = openApp("/services", null, catalog);
    expect(await screen.findByText("NPR 400 an hour")).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Maths tutoring" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Customer sign-in" })).toBeVisible();
    expect(window.history.state).toMatchObject({ usr: { from: "/customer/services/7" } });
  });

  test("areas still arrive when the session check fails first", async () => {
    let answer: (reply: { data: unknown }) => void = () => undefined;
    openApp("/services", null, {
      ...catalog,
      "GET /catalog/zones/": () => new Promise((resolve) => (answer = resolve)),
    });
    await screen.findByText("Maths tutoring");
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    act(() => answer({ data: [{ id: 1, name: "Baneshwor", is_active: true }] }));
    expect(await screen.findByText("Baneshwor")).toBeVisible();
  });

  test("students see prices without a booking link", async () => {
    openApp("/services", "student", catalog);
    await screen.findByRole("link", { name: "My account" });
    expect(await screen.findByText("Maths tutoring")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Maths tutoring" })).toBeNull();
  });

  test("the example booking moves through its stages", async () => {
    const { user } = openApp("/how-it-works", null);
    await user.click(await screen.findByRole("button", { name: "Under way" }));
    expect(screen.getByRole("button", { name: "Under way" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("In progress")).toHaveLength(2);
    expect(screen.getByText(/The student has checked in/)).toBeVisible();
  });

  test("the example starts at 16:00 in Nepal, three days ahead", () => {
    // 23:00 UTC is already the next day in Nepal.
    expect(exampleStart(Date.parse("2026-01-01T23:00:00Z"))).toBe("2026-01-05T10:15:00.000Z");
  });

  test("help can be searched, and says when nothing matches", async () => {
    expect(matching("  CANCEL shift ").map(({ about }) => about)).toEqual(["business"]);
    const { user } = openApp("/help", null);
    const search = await screen.findByLabelText("Search the questions");
    await user.type(search, "zebra");
    expect(screen.getByText("No question matches those words.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Clear the search" }));
    expect(screen.getAllByRole("group")).toHaveLength(QUESTIONS.length);
  });

  test("missing company details are marked, not invented", async () => {
    openApp("/contact", null);
    expect((await screen.findAllByText(/To be completed/)).length).toBeGreaterThan(3);
  });

  test("a signed-in visitor sees their account link, and home opens their account", async () => {
    const { user } = openApp("/help", "customer", { "GET /bookings/": page([makeBooking()]) });
    expect(await screen.findByRole("link", { name: "My account" })).toHaveAttribute("href", "/customer/bookings");
    await user.click(screen.getByRole("link", { name: "KaamSathi" }));
    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeVisible();
  });

  test("the phone menu opens and closes", async () => {
    const { user } = openApp("/help", null, catalog);
    const menu = await screen.findByRole("button", { name: "Menu" });
    await user.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    await user.click(within(screen.getByRole("navigation", { name: "Main" })).getByText("Services"));
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("separate sign-in pages", () => {
  test.each([
    ["student", "/student/earnings"],
    ["business", "/business/jobs"],
    ["customer", "/customer/bookings"],
  ] as const)("a signed-out visitor to a %s page gets that sign-in page", async (role, path) => {
    openApp(path, null);
    await waitFor(() => expect(window.location.pathname).toBe(`/${role}/sign-in`));
  });

  test("shared pages ask which account, and remember the page", async () => {
    const { user } = openApp("/profile", null);
    await user.click(await screen.findByRole("link", { name: "Student sign-in", description: "" }).catch(
      () => screen.getAllByRole("link", { name: "Student sign-in" })[0] as HTMLElement,
    ));
    expect(await screen.findByRole("heading", { level: 1, name: "Student sign-in" })).toBeVisible();
    expect(window.history.state).toMatchObject({ usr: { from: "/profile" } });
  });

  const signInWith = async (path: string, actual: SelfServiceRole, from?: string) => {
    const app = openApp(from ?? path, null, {
      "POST /auth/otp/request/": codeSent,
      "POST /auth/otp/verify/": { data: { access: "token-1", user: makeUser(actual) } },
      "GET /bookings/": page([]),
      "GET /business/shifts/": page([]),
    });
    await app.user.type(await screen.findByLabelText("Mobile number"), "9811111111");
    await app.user.click(screen.getByRole("button", { name: "Send code" }));
    await app.user.type(await screen.findByLabelText("6-digit code"), "123456");
    await app.user.click(screen.getByRole("button", { name: "Continue" }));
    return app;
  };

  test("another account type opens its own portal and explains why", async () => {
    await signInWith("/business/sign-in", "customer");
    expect(await screen.findByText(/signed in with a customer account.*use a business account/i)).toBeVisible();
    expect(window.location.pathname).toBe("/customer/bookings");
  });

  test("a page of another account type is not opened after sign-in", async () => {
    await signInWith("", "customer", "/student/earnings");
    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeVisible();
    expect(window.location.pathname).toBe("/customer/bookings");
  });

  test("the right account type sees no notice", async () => {
    await signInWith("/business/sign-in", "business");
    await waitFor(() => expect(window.location.pathname).toBe("/business/shifts"));
    expect(screen.queryByText(/You are signed in with/)).toBeNull();
  });
});
