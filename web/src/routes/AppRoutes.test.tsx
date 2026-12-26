import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { failure, page } from "../test/fakeApi";
import { makeBooking, makeUser } from "../test/fixtures";
import { openApp } from "../test/render";

const bookings = { "GET /bookings/": page([makeBooking()]) };

describe("sign-in", () => {
  test("sends a visitor to sign in, then back to the page they asked for", async () => {
    const { user, calls } = openApp("/customer/bookings/11", null, {
      "POST /auth/otp/request/": { status: 202, data: { message: "Code sent.", expires_in: 300, debug_code: "123456" } },
      "POST /auth/otp/verify/": { data: { access: "token-1", user: makeUser("customer") } },
      "GET /bookings/11/": { data: makeBooking() },
    });

    await user.type(await screen.findByLabelText("Mobile number"), "9800000002");
    await user.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByText("123456")).toBeVisible();
    await user.type(screen.getByLabelText("6-digit code"), "123456");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Home tutoring" })).toBeVisible();
    expect(calls.at(-1)?.headers).toBeDefined();
    expect(window.location.pathname).toBe("/customer/bookings/11");
  });

  test("a new phone chooses a role and sends the same code again", async () => {
    const { user, calls } = openApp("/sign-in", null, {
      "POST /auth/otp/request/": { status: 202, data: { message: "Code sent.", expires_in: 300 } },
      "POST /auth/otp/verify/": ({ body }) =>
        (body as { role?: string }).role
          ? { data: { access: "token-1", user: makeUser("customer") } }
          : failure(400, "Choose an account type.", { role: ["Choose an account type."] }),
      ...bookings,
    });
    await user.type(await screen.findByLabelText("Mobile number"), "9811111111");
    await user.click(screen.getByRole("button", { name: "Send code" }));
    await user.type(await screen.findByLabelText("6-digit code"), "654321");
    expect(screen.queryByText(/Development server/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await user.click(await screen.findByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Choose an account type.")).toBeVisible();
    await user.click(screen.getByLabelText("I need help with something"));
    await user.type(screen.getByLabelText("Full name"), "Asha Shrestha");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeVisible();
    expect(calls.filter((call) => call.key === "POST /auth/otp/verify/").at(-1)?.body).toEqual({
      phone: "9811111111", code: "654321", role: "customer", full_name: "Asha Shrestha",
    });
  });

  test("shows the API's message beside the field, and can start over", async () => {
    const { user } = openApp("/sign-in", null, {
      "POST /auth/otp/request/": failure(400, "Bad.", { phone: ["Enter a Nepali mobile number."] }),
    });
    await user.type(await screen.findByLabelText("Mobile number"), "12");
    await user.click(screen.getByRole("button", { name: "Send code" }));
    const input = await screen.findByLabelText("Mobile number");
    await waitFor(() => expect(input).toBeInvalid());
    expect(input).toHaveAccessibleDescription(/Enter a Nepali mobile number/);
  });

  test("a wrong code keeps the person on the code step", async () => {
    const { user } = openApp("/sign-in", null, {
      "POST /auth/otp/request/": { status: 202, data: { message: "Code sent.", expires_in: 300 } },
      "POST /auth/otp/verify/": failure(401, "That code is wrong or has expired."),
    });
    await user.type(await screen.findByLabelText("Mobile number"), "9811111111");
    await user.click(screen.getByRole("button", { name: "Send code" }));
    await user.type(await screen.findByLabelText("6-digit code"), "111111");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("wrong or has expired");
    await user.click(screen.getByRole("button", { name: "Send a new code" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Change number" }));
    expect(screen.getByLabelText("Mobile number")).toHaveValue("9811111111");
  });
});

describe("session", () => {
  test("keeps nothing in browser storage", async () => {
    openApp("/", "customer", bookings);
    await screen.findByRole("heading", { name: "My bookings" });
    expect(window.localStorage).toHaveLength(0);
    expect(window.sessionStorage).toHaveLength(0);
    expect(document.cookie).toBe("");
  });

  test("an unreachable server offers a retry instead of the sign-in page", async () => {
    let isUp = false;
    const { user } = openApp("/", "customer", {
      ...bookings,
      "POST /auth/refresh/": () => (isUp ? { data: { access: "token-1" } } : { status: 503 }),
    });
    expect(await screen.findByText(/our side/)).toBeVisible();
    isUp = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeVisible();
  });

  test("signing out ends the session on the server and forgets it here", async () => {
    const { user, calls } = openApp("/", "customer", { ...bookings, "POST /auth/logout/": { status: 204 } });
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByLabelText("Mobile number")).toBeVisible();
    expect(calls.map((call) => call.key)).toContain("POST /auth/logout/");
    // Whoever signs in next must not land on the last person's page.
    expect(window.history.state).toMatchObject({ usr: null });
  });

  test("signing out waits for its turn with the shared cookie", async () => {
    const turns: (() => void)[] = [];
    let isBusy = false;
    const request = async <T,>(_name: string, task: () => Promise<T>) => {
      if (isBusy) await new Promise<void>((go) => turns.push(go));
      return task();
    };
    Object.defineProperty(navigator, "locks", { configurable: true, value: { request } });
    const { user, calls } = openApp("/", "customer", { ...bookings, "POST /auth/logout/": { status: 204 } });
    const button = await screen.findByRole("button", { name: "Sign out" });
    isBusy = true;
    await user.click(button);
    await waitFor(() => expect(turns).toHaveLength(1));
    expect(calls.map((call) => call.key)).not.toContain("POST /auth/logout/");
    turns[0]?.();
    expect(await screen.findByLabelText("Mobile number")).toBeVisible();
    Reflect.deleteProperty(navigator, "locks");
  });

  test("says so when signing out did not work", async () => {
    const { user } = openApp("/", "customer", { ...bookings, "POST /auth/logout/": { status: 500 } });
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("You are still signed in.")).toBeVisible();
  });
});

describe("route guards", () => {
  test.each([
    ["customer", "/business/jobs", "/customer/bookings"],
    ["student", "/customer/bookings", "/student"],
    ["business", "/student/earnings", "/business/shifts"],
    ["customer", "/verification", "/customer/bookings"],
  ] as const)("a %s opening %s lands on %s", async (role, path, home) => {
    openApp(path, role, { "GET /bookings/": page([]), "GET /business/shifts/": page([]) });
    await waitFor(() => expect(window.location.pathname).toBe(home));
  });

  test("unknown addresses and ids say so", async () => {
    openApp("/customer/bookings/abc", "customer");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("the bare portal address opens that portal's first page", async () => {
    openApp("/customer", "customer", bookings);
    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeVisible();
  });
});

describe("shell", () => {
  test("the menu button opens the menu, and choosing a page closes it and moves focus", async () => {
    const { user } = openApp("/", "customer", { ...bookings, "GET /disputes/": page([]) });
    await screen.findByRole("heading", { name: "My bookings" });
    const menu = screen.getByRole("button", { name: "Menu" });
    await user.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    await user.click(within(screen.getByRole("navigation", { name: "Main" })).getByText("Disputes"));
    expect(await screen.findByText("You have not reported a problem")).toBeVisible();
    expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  test("the draft privacy page is open to everyone", async () => {
    openApp("/privacy", null);
    expect(await screen.findByText(/Draft, pending legal review/)).toBeVisible();
    expect(screen.getAllByText(/To be completed/).length).toBeGreaterThan(3);
  });
});
