import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";

import { toApiError, type ApiError } from "../api/errors";
import { useAuth, useUser } from "../auth/context";
import { ErrorAlert } from "./Alert";
import { BrandMark } from "./Brand";
import { Button } from "./Button";

type NavItem = [to: string, label: string];

const NAV: NavItem[] = [
  ["/", "Overview"],
  ["/kyc", "Verification"],
  ["/bookings", "Bookings"],
  ["/shifts", "Shifts"],
  ["/payments", "Payments"],
  ["/payouts", "Payouts"],
  ["/disputes", "Disputes"],
  ["/users", "Users"],
  ["/catalog", "Catalog"],
  ["/settings", "Settings"],
  ["/audit", "Audit log"],
];

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-10 items-center rounded-button px-3 font-medium pointer-coarse:min-h-12 ${
    isActive ? "bg-primary text-on-primary" : "hover:bg-surface"
  }`;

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
  const { pathname } = useLocation();
  // Remembering where the menu was opened closes it on every navigation.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const isMenuOpen = menuPath === pathname;
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-button bg-primary px-4 py-3 text-on-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10"
      >
        Skip to content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[100rem] items-center gap-2 px-4 py-2">
          <NavLink to="/" className="mr-auto flex min-h-12 items-center gap-2 text-xl font-bold">
            <BrandMark />
            KaamSathi operations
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
      <div className="mx-auto grid max-w-[100rem] gap-6 px-4 py-6 md:grid-cols-[11rem_minmax(0,1fr)]">
        <div id="main-menu" className={`${isMenuOpen ? "grid" : "hidden"} content-start gap-4 md:grid`}>
          <nav aria-label="Main">
            <ul className="grid gap-1">
              {NAV.map(([to, label]) => (
                <li key={to}>
                  <NavLink to={to} end={to === "/"} className={navClass}>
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
          <Outlet />
        </main>
      </div>
    </>
  );
}
