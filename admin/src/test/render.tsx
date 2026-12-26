import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { App } from "../App";
import { fakeApi } from "./fakeApi";
import { STAFF } from "./fixtures";

type Routes = Parameters<typeof fakeApi>[0];

/** Opens the whole app at a path, signed in as staff unless told otherwise. */
export function openApp(path: string, routes: Routes = {}, { isSignedIn = true } = {}) {
  const session: Routes = isSignedIn
    ? {
        "POST /auth/refresh/": { data: { access: "token-1" } },
        "GET /me/": { data: STAFF },
      }
    : { "POST /auth/refresh/": { status: 401 } };
  const calls = fakeApi({
    ...session,
    ...routes,
  });
  window.history.replaceState(null, "", path);
  const user = userEvent.setup();
  return { calls, user, ...render(<App />) };
}
