import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";

import { failure, page } from "../test/fakeApi";
import { STAFF } from "../test/fixtures";
import { openApp } from "../test/render";

test("staff sign in with a password and return to the page they asked for", async () => {
  let isRight = false;
  const { user, calls } = openApp(
    "/users?role=student",
    {
      "POST /auth/staff/login/": () =>
        isRight ? { data: { access: "token-1", user: STAFF } } : failure(401, "Phone or password is incorrect."),
      "GET /ops/users/": page([]),
    },
    { isSignedIn: false },
  );
  await user.click(await screen.findByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Enter your password.")).toBeVisible();

  await user.type(screen.getByLabelText("Mobile number"), "9800000001");
  await user.type(screen.getByLabelText("Password"), "wrong");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Phone or password is incorrect.")).toBeVisible();
  expect(screen.getByLabelText("Password")).toHaveValue("");

  isRight = true;
  await user.type(screen.getByLabelText("Password"), "right");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("No accounts match.")).toBeVisible();
  expect(calls.at(-1)?.params).toEqual({ role: "student", page: 1 });
  expect(window.localStorage).toHaveLength(0);
});

test("an account that is not staff sees nothing but a way out", async () => {
  const { user, calls } = openApp("/", {
    "GET /me/": { data: { ...STAFF, is_staff: false, role: "customer" } },
    "POST /auth/logout/": { status: 204 },
  });
  expect(await screen.findByRole("heading", { name: "This account is not for operations" })).toBeVisible();
  expect(calls.some((call) => call.key.includes("/ops/"))).toBe(false);
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByLabelText("Password")).toBeVisible();
});

test("an unreachable server offers a retry", async () => {
  let isUp = false;
  const { user } = openApp("/nowhere", {
    "POST /auth/refresh/": () => (isUp ? { data: { access: "token-1" } } : { status: 502 }),
  });
  await user.click(await screen.findByRole("button", { name: "Try again" }));
  await screen.findByRole("button", { name: "Try again" });
  isUp = true;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("signing out returns to the sign-in page, or says why it could not", async () => {
  let isUp = false;
  const { user } = openApp("/users", {
    "GET /ops/users/": page([]),
    "POST /auth/logout/": () => (isUp ? { status: 204 } : { status: 503 }),
  });
  await user.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByText("You are still signed in.")).toBeVisible();
  isUp = true;
  await user.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(window.location.pathname).toBe("/sign-in"));
});
