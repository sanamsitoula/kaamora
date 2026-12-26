import { Link, useLocation } from "react-router";

import { PORTALS } from "../../auth/home";
import { PORTAL_TEXT } from "./portals";

/** The three kinds of account, each a full-width way in. */
export function PortalDoors({ headingLevel: Heading = "h3" }: { headingLevel?: "h2" | "h3" }) {
  const state: unknown = useLocation().state;
  return (
    <ul className="border-b-2 border-dashed border-control">
      {PORTALS.map((role) => (
        <li
          key={role}
          className="relative grid items-center gap-x-10 gap-y-1 border-t-2 border-dashed border-control py-6 transition-[background-color,color,padding] duration-200 hover:bg-marigold hover:text-on-marigold [&:hover_a]:outline-on-marigold motion-safe:hover:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:py-8"
        >
          <Heading className="text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
            {PORTAL_TEXT[role].who}
          </Heading>
          <div>
            <p className="text-lg">{PORTAL_TEXT[role].line}</p>
            <Link
              to={`/${role}/sign-in`}
              state={state}
              className="inline-flex min-h-12 items-center text-lg font-bold underline underline-offset-4 after:absolute after:inset-0"
            >
              {PORTAL_TEXT[role].signIn}
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
