import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

/** Shared by every layout, so moving from one to another also counts as a navigation. */
let lastPath: string | null = null;

export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-button bg-primary px-4 py-3 text-on-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10"
    >
      Skip to content
    </a>
  );
}

/** After a navigation, start at the top and tell screen readers where the page begins. */
export function useMainFocus() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const isFirst = lastPath === null;
    const isSame = lastPath === pathname;
    lastPath = pathname;
    if (isFirst || isSame) return;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);
  return main;
}
