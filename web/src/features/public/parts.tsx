import type { ReactNode } from "react";

import { Facts } from "../../components/layout";
import { COMPANY } from "./company";

/** Something only the company or its lawyer can supply. */
export function Blank({ children }: { children: ReactNode }) {
  return (
    <mark className="rounded bg-marigold px-1 font-semibold text-on-marigold">[To be completed: {children}]</mark>
  );
}

const link = (href: string, text: string) => (
  <a href={href} className="inline-flex min-h-12 items-center underline underline-offset-4">
    {text}
  </a>
);

export function Contact() {
  const { legalName, address, email, phone, hours } = COMPANY;
  return (
    <Facts
      items={[
        ["Company", legalName ?? <Blank>registered company name</Blank>],
        ["Address", address ?? <Blank>office address</Blank>],
        ["Email", email ? link(`mailto:${email}`, email) : <Blank>support email</Blank>],
        ["Phone", phone ? link(`tel:${phone}`, phone) : <Blank>support phone number</Blank>],
        ["Open", hours ?? <Blank>support hours</Blank>],
      ]}
    />
  );
}

export const WhoToPay = () => <Blank>who receives the money: our office, an account, or the student</Blank>;
export const CommissionRate = () => <Blank>the commission rate</Blank>;

/** A narrow column for text that is read from top to bottom. */
export function Document({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-3xl px-4 py-10 md:py-14">{children}</div>;
}

type Tone = "plain" | "surface" | "brand" | "marigold";

const TONES: Record<Tone, string> = {
  plain: "",
  surface: "border-y border-line bg-surface",
  brand: "bg-brand text-on-brand",
  marigold: "bg-marigold text-on-marigold",
};

/** A full-width stretch of a public page. */
export function Band({
  title,
  intro,
  tone = "plain",
  isSplit = false,
  children,
}: {
  title: string;
  intro?: ReactNode;
  tone?: Tone;
  /** Puts the heading beside the content on wide screens. */
  isSplit?: boolean;
  children?: ReactNode;
}) {
  const columns = isSplit ? "md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-14" : "";
  return (
    <section aria-label={title} className={TONES[tone]}>
      <div className={`mx-auto grid max-w-7xl gap-8 px-4 py-16 md:gap-12 md:py-28 ${columns}`}>
        <div className={isSplit ? "max-w-md" : "max-w-3xl"}>
          <h2 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">{title}</h2>
          {intro && <p className="mt-4 max-w-xl text-lg sm:text-xl">{intro}</p>}
        </div>
        {children && <div className="min-w-0">{children}</div>}
      </div>
    </section>
  );
}

/** The opening of every public page except the home page. `figure` shows the subject under the words. */
export function Opening({
  title,
  children,
  actions,
  figure,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  figure?: ReactNode;
}) {
  return (
    <header className="bg-marigold text-on-marigold">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-14 md:py-20">
        <h1 className="max-w-5xl text-5xl leading-none font-extrabold tracking-tight sm:text-6xl lg:text-7xl">{title}</h1>
        <p className="max-w-2xl text-lg sm:text-xl">{children}</p>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        {figure && <div className="mt-6">{figure}</div>}
      </div>
    </header>
  );
}

/** Lines of facts, divided like the perforation on a ticket. */
export function FactList({ items }: { items: readonly (readonly [title: string, text: ReactNode])[] }) {
  return (
    <dl className="grid">
      {items.map(([title, text]) => (
        <div key={title} className="border-t border-dashed border-current/30 py-5 first:border-t-0 first:pt-0">
          <dt className="text-xl font-semibold">{title}</dt>
          <dd className="mt-1 max-w-prose">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Steps as one strip of coupons: side by side on wide screens, stacked on a phone. */
export function Steps({ items }: { items: readonly (readonly [title: string, text: string])[] }) {
  return (
    <ol className="grid rounded-ticket border border-control bg-surface text-ink lg:auto-cols-fr lg:grid-flow-col">
      {items.map(([title, text]) => (
        <li
          key={title}
          className="border-t-2 border-dashed border-control p-5 first:border-0 lg:border-t-0 lg:border-l-2 lg:py-8"
        >
          <h3 className="text-xl leading-tight font-bold sm:text-2xl lg:min-h-[2.5em]">{title}</h3>
          <p className="mt-2 max-w-prose">{text}</p>
        </li>
      ))}
    </ol>
  );
}

/** Two short lists that only make sense beside each other. */
export function Ledger({ sides }: { sides: readonly (readonly [title: string, items: ReactNode])[] }) {
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-0">
      {sides.map(([title, items]) => (
        <div key={title} className="md:not-first:border-l-2 md:not-first:border-dashed md:not-first:border-control md:not-first:pl-12 md:first:pr-12">
          <h3 className="mb-6 text-2xl font-extrabold sm:text-3xl">{title}</h3>
          {items}
        </div>
      ))}
    </div>
  );
}
