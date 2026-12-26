import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

import { Button } from "../components/Button";
import { useAuth } from "./context";

function CentredMessage({ children }: { children: ReactNode }) {
  return <main className="mx-auto grid max-w-lg justify-items-start gap-4 p-6 pt-24">{children}</main>;
}

/** Operations staff only. The API checks the same thing on every request. */
export function RequireStaff() {
  const { state, restore, signOut } = useAuth();
  const location = useLocation();

  if (state.status === "loading") {
    return (
      <CentredMessage>
        <p role="status">Opening operations…</p>
      </CentredMessage>
    );
  }
  if (state.status === "unreachable") {
    return (
      <CentredMessage>
        <h1 className="text-2xl font-bold">KaamSathi is not answering</h1>
        <p role="alert">{state.message}</p>
        <Button onClick={() => void restore()}>Try again</Button>
      </CentredMessage>
    );
  }
  if (state.status === "anonymous") {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/sign-in" replace state={state.isDeliberate ? null : { from }} />;
  }
  if (!state.user.is_staff) {
    return (
      <CentredMessage>
        <h1 className="text-2xl font-bold">This account is not for operations</h1>
        <Button onClick={() => void signOut()}>Sign out</Button>
      </CentredMessage>
    );
  }
  return <Outlet />;
}
