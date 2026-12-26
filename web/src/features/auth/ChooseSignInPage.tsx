import { Navigate } from "react-router";

import { useAuth } from "../../auth/context";
import { homeFor } from "../../auth/home";
import { useDocumentTitle } from "../../components/layout";
import { PortalDoors } from "./PortalDoors";

export function ChooseSignInPage() {
  const { state } = useAuth();
  useDocumentTitle("Sign in");
  if (state.status === "authenticated" && state.user.role !== "admin") {
    return <Navigate to={homeFor(state.user.role)} replace />;
  }
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 md:py-16">
      <div>
        <h1 className="text-5xl leading-none font-extrabold tracking-tight sm:text-6xl">Which account is yours?</h1>
        <p className="mt-2 text-lg text-ink-muted">Each type has its own sign-in page.</p>
      </div>
      <PortalDoors headingLevel="h2" />
    </div>
  );
}
