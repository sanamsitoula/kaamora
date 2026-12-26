import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { Role } from "../api/types";
import { App } from "../App";
import { fakeApi } from "./fakeApi";
import { makeUser } from "./fixtures";

type Routes = Parameters<typeof fakeApi>[0];

/** Opens the whole app at a path, signed in with the given role. */
export function openApp(path: string, role: Role | null, routes: Routes = {}) {
  const session: Routes = role
    ? {
        "POST /auth/refresh/": { data: { access: "token-1" } },
        "GET /me/": { data: makeUser(role) },
      }
    : { "POST /auth/refresh/": { status: 401 } };
  const calls = fakeApi({
    "GET /notifications/": { data: { count: 0, next: null, previous: null, results: [] } },
    ...session,
    ...routes,
  });
  window.history.replaceState(null, "", path);
  const user = userEvent.setup();
  return { calls, user, ...render(<App />) };
}
