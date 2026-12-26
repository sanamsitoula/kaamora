import { type ReactNode, useEffect } from "react";

const APP_NAME = "KaamSathi";

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | ${APP_NAME}`;
  }, [title]);
}

export function Page({
  title,
  intro,
  actions,
  isTitleHidden = false,
  children,
}: {
  title: string;
  intro?: ReactNode;
  actions?: ReactNode;
  /** Use when a ticket at the top of the page already carries the h1. */
  isTitleHidden?: boolean;
  children: ReactNode;
}) {
  useDocumentTitle(title);
  return (
    <div className="grid gap-6">
      {!isTitleHidden && (
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
            {intro && <p className="mt-1 max-w-prose text-ink-muted">{intro}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3" aria-label={title}>
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Label and value pairs. Rows without a value are left out. */
export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="font-medium whitespace-pre-line tabular-nums">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function TicketList({ children }: { children: ReactNode }) {
  return <ul className="grid gap-3">{children}</ul>;
}
