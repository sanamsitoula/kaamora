import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useAuth } from "../../auth/context";
import { homeFor } from "../../auth/home";
import { Brand } from "../../components/Brand";
import { Button, LinkButton } from "../../components/Button";
import { SkipLink, useMainFocus } from "../../components/navigation";

type LinkItem = [to: string, label: string];

const MENU: LinkItem[] = [
  ["/services", "Services"],
  ["/for-students", "Students"],
  ["/for-businesses", "Businesses"],
  ["/how-it-works", "How it works"],
  ["/help", "Help"],
];

const FOOTER: [title: string, links: LinkItem[]][] = [
  [
    "Use KaamSathi",
    [
      ["/services", "Services and prices"],
      ["/for-customers", "For customers"],
      ["/for-students", "For students"],
      ["/for-businesses", "For businesses"],
    ],
  ],
  [
    "Sign in",
    [
      ["/customer/sign-in", "Customer sign-in"],
      ["/student/sign-in", "Student sign-in"],
      ["/business/sign-in", "Business sign-in"],
    ],
  ],
  [
    "Good to know",
    [
      ["/how-it-works", "How it works"],
      ["/safety", "Safety"],
      ["/help", "Help"],
      ["/about", "About us"],
      ["/contact", "Contact"],
    ],
  ],
  [
    "Rules",
    [
      ["/terms", "Terms of use"],
      ["/privacy", "Privacy"],
      ["/delete-account", "Delete your account"],
    ],
  ],
];

const menuClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-12 items-center rounded-button px-3 font-medium underline-offset-4 hover:underline ${
    isActive ? "underline decoration-current decoration-4" : ""
  }`;

function AccountLink() {
  const { state } = useAuth();
  const role = state.status === "authenticated" ? state.user.role : "admin";
  return role === "admin" ? (
    <LinkButton to="/sign-in" variant="ink">Sign in</LinkButton>
  ) : (
    <LinkButton to={homeFor(role)} variant="ink">My account</LinkButton>
  );
}

function Header() {
  const { pathname } = useLocation();
  // Remembering where the menu was opened closes it on every navigation.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const isMenuOpen = menuPath === pathname;
  return (
    <header className="bg-marigold text-on-marigold">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2">
        <Link to="/" className="mr-auto flex min-h-12 items-center">
          <Brand isCompact isOnMarigold />
        </Link>
        <Button
          variant="outline"
          className="lg:hidden"
          aria-expanded={isMenuOpen}
          aria-controls="public-menu"
          onClick={() => setMenuPath(isMenuOpen ? null : pathname)}
        >
          Menu
        </Button>
        <nav
          id="public-menu"
          aria-label="Main"
          className={`${isMenuOpen ? "block" : "hidden"} order-last w-full lg:order-none lg:block lg:w-auto`}
        >
          <ul className="grid lg:flex">
            {MENU.map(([to, label]) => (
              <li key={to}>
                <NavLink to={to} className={menuClass} onClick={() => setMenuPath(null)}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <AccountLink />
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="bg-brand text-on-brand">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12">
        <nav aria-label="All pages" className="grid grid-cols-2 gap-8 lg:grid-cols-4">
          {FOOTER.map(([title, links]) => (
            <div key={title}>
              <h2 className="font-semibold">{title}</h2>
              <ul className="mt-1">
                {links.map(([to, label]) => (
                  <li key={to}>
                    <Link to={to} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="text-sm">
          <span translate="no">KaamSathi</span> means “work companion” in Nepali. All times are Nepal time.
        </p>
      </div>
    </footer>
  );
}

/** Header and footer for pages that anyone can open. */
export function PublicLayout() {
  const main = useMainFocus();
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <Header />
      <main id="main" ref={main} tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
