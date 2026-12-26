import type { ReactNode } from "react";
import { Link } from "react-router";

import type { StatusLabel } from "../lib/status";
import { kathmanduParts } from "../lib/time";
import { StatusBadge } from "./StatusBadge";

interface TicketProps {
  startsAt: string;
  title: string;
  /** Makes the whole ticket open the detail screen. */
  to?: string;
  status: StatusLabel;
  /** Past or cancelled work loses the marigold stub. */
  isUpcoming: boolean;
  money?: string | undefined;
  headingLevel?: "h1" | "h2" | "h3" | "p";
  children?: ReactNode;
}

/** The work ticket: when on the stub, what and where past the perforation. */
export function Ticket({
  startsAt,
  title,
  to,
  status,
  isUpcoming,
  money,
  headingLevel: Heading = "h3",
  children,
}: TicketProps) {
  const { weekday, date, time } = kathmanduParts(startsAt);
  const stub = isUpcoming ? "bg-marigold text-on-marigold" : "bg-background text-ink-muted";
  return (
    <article className="relative flex overflow-hidden rounded-ticket border border-line bg-surface has-[a:hover]:border-primary">
      <time
        dateTime={startsAt}
        className={`flex w-24 shrink-0 flex-col justify-center border-r-2 border-dashed border-line px-2 py-4 text-center tabular-nums sm:w-32 ${stub}`}
      >
        <span className="text-sm font-semibold">{weekday}</span>
        <span className="font-semibold">{date}</span>
        <span className="text-2xl leading-tight font-bold sm:text-3xl">{time}</span>
      </time>
      <div className="grid min-w-0 flex-1 content-center gap-1 p-4">
        <Heading className={Heading === "h1" ? "text-2xl font-bold" : "text-lg font-bold"}>
          {to ? (
            <Link to={to} className="after:absolute after:inset-0 after:rounded-ticket">
              {title}
            </Link>
          ) : (
            title
          )}
        </Heading>
        <div className="text-ink-muted">{children}</div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <StatusBadge {...status} />
          {money && <span className="text-lg font-bold tabular-nums">{money}</span>}
        </div>
      </div>
    </article>
  );
}
