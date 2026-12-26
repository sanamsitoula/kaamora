import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";

import { useAuth } from "../../auth/context";
import { homeFor } from "../../auth/home";
import { useDocumentTitle } from "../../components/layout";
import { AccountStep } from "./AccountStep";
import { CodeStep } from "./CodeStep";
import { PhoneStep } from "./PhoneStep";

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

export function SignInPage() {
  const { state, signIn } = useAuth();
  const location = useLocation();
  const [step, setStep] = useState<Step>({ name: "phone", phone: "" });
  useDocumentTitle("Sign in");

  if (state.status === "authenticated" && state.user.role !== "admin") {
    return <Navigate to={returnPath(location.state) ?? homeFor(state.user.role)} replace />;
  }

  const startOver = () =>
    setStep({ name: "phone", phone: step.name === "code" ? step.sent.phone : step.phone });

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-4 py-10">
      <div>
        <p className="text-3xl font-bold text-primary">KaamSathi</p>
        <p className="text-ink-muted">Local work, done by students you can trust.</p>
      </div>
      {step.name === "phone" && (
        <PhoneStep defaultPhone={step.phone} onSent={(sent) => setStep({ name: "code", sent })} />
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
        <AccountStep phone={step.phone} code={step.code} signIn={signIn} onStartOver={startOver} />
      )}
      <p className="text-sm text-ink-muted">
        <Link to="/privacy" className="inline-flex min-h-12 items-center underline underline-offset-4">
          How we use your information
        </Link>
      </p>
    </main>
  );
}
