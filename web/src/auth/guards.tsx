import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

import type { SelfServiceRole } from "../api/types";
import { Button } from "../components/Button";
import { useAuth, useUser } from "./context";
import { homeFor, signInPathFor } from "./home";

function CentredMessage({ children }: { children: ReactNode }) {
  return <main className="mx-auto grid max-w-lg justify-items-start gap-4 p-6 pt-24">{children}</main>;
}

/** Wait for the session, then either show the app or send people to sign in. */
export function RequireSession() {
  const { state, restore } = useAuth();
  const location = useLocation();

  if (state.status === "loading") {
    return (
      <CentredMessage>
        <p role="status">Opening KaamSathi…</p>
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
    return <Navigate to={signInPathFor(location.pathname)} replace state={state.isDeliberate ? null : { from: location.pathname }} />;
  }
  return <Outlet />;
}

/** Hides screens for other roles. The API enforces the same rule itself. */
export function RequireRole({ roles }: { roles: SelfServiceRole[] }) {
  const { role } = useUser();
  return roles.some((allowed) => allowed === role) ? <Outlet /> : <Navigate to="/" replace />;
}

export function RoleHome() {
  return <Navigate to={homeFor(useUser().role)} replace />;
}
