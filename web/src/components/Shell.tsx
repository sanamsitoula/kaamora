import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";

import { useApi } from "../api/hooks";
import { toApiError, type ApiError } from "../api/errors";
import type { Role } from "../api/types";
import { useAuth, useUser } from "../auth/context";
import { wantedRole } from "../auth/home";
import { Alert, ErrorAlert } from "./Alert";
import { Brand } from "./Brand";
import { Button } from "./Button";
import { SkipLink, useMainFocus } from "./navigation";

type NavItem = [to: string, label: string];

const SHARED: NavItem[] = [
  ["/disputes", "Disputes"],
  ["/profile", "Profile"],
];

const NAV: Record<Role, NavItem[]> = {
  customer: [
    ["/customer/bookings", "My bookings"],
    ["/customer/services", "Book a service"],
    ["/ratings", "Ratings"],
    ...SHARED,
  ],
  student: [
    ["/student", "Home"],
    ["/student/gigs", "All gigs"],
    ["/student/shifts", "Find shifts"],
    ["/student/applications", "My applications"],
    ["/student/availability", "Availability"],
    ["/student/earnings", "Earnings"],
    ["/ratings", "Ratings"],
    ["/verification", "Verification"],
    ...SHARED,
  ],
  business: [
    ["/business/shifts", "Shifts"],
    ["/business/jobs", "Jobs"],
    ["/verification", "Verification"],
    ...SHARED,
  ],
  admin: [],
};

const UNREAD_POLL_MS = 60_000;

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-12 items-center rounded-button px-3 font-medium ${
    isActive ? "bg-primary text-on-primary" : "hover:bg-surface"
  }`;

function useHasUnread(): boolean {
  const { data } = useApi("/notifications/", { query: { page: 1 } }, { refetchInterval: UNREAD_POLL_MS });
  return data?.results.some((item) => item.read_at === null) ?? false;
}

function SignOutButton() {
  const { signOut } = useAuth();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const leave = async () => {
    setIsBusy(true);
    setError(null);
    try {
      await signOut();
    } catch (failure) {
      setError(toApiError(failure));
      setIsBusy(false);
    }
  };
  return (
    <div className="grid gap-2">
      <Button variant="secondary" onClick={() => void leave()} busyLabel={isBusy && "Signing out…"}>
        Sign out
      </Button>
      {error && <p className="text-sm">You are still signed in.</p>}
      <ErrorAlert error={error} />
    </div>
  );
}

/** Header, navigation and the current screen. */
export function Shell() {
  const user = useUser();
  const location = useLocation();
  const { pathname } = location;
  const wanted = wantedRole(location.state);
  // Remembering where the menu was opened closes it on every navigation.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const isMenuOpen = menuPath === pathname;
  const hasUnread = useHasUnread();
  const main = useMainFocus();

  return (
    <>
      <SkipLink />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-4 py-2 sm:gap-2">
          <NavLink to="/" className="mr-auto flex min-h-12 items-center text-primary">
            <Brand isCompact />
          </NavLink>
          <NavLink to="/notifications" className="flex min-h-12 items-center gap-2 rounded-button px-1 font-medium sm:px-3">
            Notifications
            {hasUnread && (
              <span className="rounded-full bg-marigold px-2 text-sm font-semibold text-on-marigold">New</span>
            )}
          </NavLink>
          <Button
            variant="secondary"
            className="md:hidden"
            aria-expanded={isMenuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuPath(isMenuOpen ? null : pathname)}
          >
            Menu
          </Button>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        <div id="main-menu" className={`${isMenuOpen ? "grid" : "hidden"} content-start gap-4 md:grid`}>
          <nav aria-label="Main">
            <ul className="grid gap-1">
              {NAV[user.role].map(([to, label]) => (
                <li key={to}>
                  <NavLink to={to} end={to === "/student"} className={navClass}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <p className="px-3 text-sm text-ink-muted">
            Signed in as {user.full_name || user.phone}
          </p>
          <SignOutButton />
        </div>
        <main id="main" ref={main} tabIndex={-1} className="min-w-0 outline-none">
          {wanted && wanted !== user.role && (
            <div className="mb-6">
              <Alert>
                You are signed in with a {user.role} account. To use a {wanted} account, sign out and sign
                in with another number.
              </Alert>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </>
  );
}
