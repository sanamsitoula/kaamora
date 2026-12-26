import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";

import type { SelfServiceRole } from "../../api/types";
import { useAuth } from "../../auth/context";
import { homeFor, portalOf, PORTALS } from "../../auth/home";
import { useDocumentTitle } from "../../components/layout";
import { AccountStep } from "./AccountStep";
import { CodeStep } from "./CodeStep";
import { PhoneStep } from "./PhoneStep";
import { PORTAL_TEXT } from "./portals";

export interface SentCode {
  phone: string;
  /** Only a development server sends this back. */
  debugCode: string | undefined;
}

type Step =
  | { name: "phone"; phone: string }
  | { name: "code"; sent: SentCode }
  | { name: "account"; phone: string; code: string };

function returnPath(state: unknown): string | null {
  if (typeof state !== "object" || state === null || !("from" in state)) return null;
  // "//host" would leave the site.
  return typeof state.from === "string" && /^\/(?!\/)/.test(state.from) ? state.from : null;
}

function OtherPortals({ role }: { role: SelfServiceRole }) {
  const state: unknown = useLocation().state;
  return (
    <nav aria-label="Other sign-in pages" className="border-t border-line pt-4">
      <p className="text-sm text-ink-muted">Not a {role}?</p>
      <ul className="flex flex-wrap gap-x-6">
        {PORTALS.filter((other) => other !== role).map((other) => (
          <li key={other}>
            <Link
              to={`/${other}/sign-in`}
              state={state}
              className="inline-flex min-h-12 items-center font-medium underline underline-offset-4"
            >
              {PORTAL_TEXT[other].signIn}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** One page for each account type. The account decides what opens, not the page. */
export function SignInPage({ role }: { role: SelfServiceRole }) {
  const { state, signIn } = useAuth();
  const location = useLocation();
  const [step, setStep] = useState<Step>({ name: "phone", phone: "" });
  const portal = PORTAL_TEXT[role];
  useDocumentTitle(portal.signIn);

  if (state.status === "authenticated" && state.user.role !== "admin") {
    const actual = state.user.role;
    const from = returnPath(location.state);
    const isTheirs = from !== null && [null, actual].includes(portalOf(from));
    return (
      <Navigate
        to={isTheirs ? from : homeFor(actual)}
        replace
        state={actual === role ? null : { wanted: role }}
      />
    );
  }

  const startOver = () =>
    setStep({ name: "phone", phone: step.name === "code" ? step.sent.phone : step.phone });

  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:py-16">
      <div className="grid max-w-md content-start gap-8 md:order-2 md:justify-self-center md:self-center">
        {step.name === "phone" && (
          <PhoneStep
            title={portal.signIn}
            defaultPhone={step.phone}
            onSent={(sent) => setStep({ name: "code", sent })}
          />
        )}
        {step.name === "code" && (
          <CodeStep
            sent={step.sent}
            onResent={(sent) => setStep({ name: "code", sent })}
            signIn={signIn}
            onNewPhone={(code) => setStep({ name: "account", phone: step.sent.phone, code })}
            onChangeNumber={startOver}
          />
        )}
        {step.name === "account" && (
          <AccountStep role={role} phone={step.phone} code={step.code} signIn={signIn} onStartOver={startOver} />
        )}
        <OtherPortals role={role} />
      </div>
      <aside
        aria-label={`About ${role} accounts`}
        className="torn grid content-between gap-10 rounded-t-ticket bg-marigold p-6 pb-10 text-on-marigold sm:p-10 sm:pb-14 md:min-h-[36rem]"
      >
        <p className="text-4xl leading-[1.02] font-extrabold tracking-tight text-balance lg:text-6xl">{portal.line}</p>
        <ul className="grid text-lg">
          {portal.points.map((point) => (
            <li key={point} className="border-t-2 border-dashed border-on-marigold/40 py-3">
              {point}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
