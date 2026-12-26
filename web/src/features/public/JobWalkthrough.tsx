import { useState } from "react";

import type { BookingStatus } from "../../api/types";
import { Ticket } from "../../components/Ticket";
import { bookingStatus } from "../../lib/status";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const NEPAL_OFFSET_MS = 5.75 * HOUR_MS;

/** 16:00 in Nepal, three days from now. */
export function exampleStart(now: number): string {
  const nepalMidnight = Math.floor((now + NEPAL_OFFSET_MS) / DAY_MS) * DAY_MS - NEPAL_OFFSET_MS;
  return new Date(nepalMidnight + 3 * DAY_MS + 16 * HOUR_MS).toISOString();
}

const START = exampleStart(Date.now());

interface Stage {
  name: string;
  status: BookingStatus;
  customer: string;
  student: string;
}

const STAGES: readonly [Stage, ...Stage[]] = [
  {
    name: "Booked",
    status: "requested",
    customer: "You chose the time and saw the full price. Our team is looking for a student.",
    student: "Nothing yet. Our team offers the job to one verified student who is free.",
  },
  {
    name: "Offered",
    status: "assigned",
    customer: "A student has been asked. You get a message when they accept.",
    student: "You see the time, the area and your pay. Accept it, or turn it down.",
  },
  {
    name: "Confirmed",
    status: "accepted",
    customer: "The student accepted. You now see their phone number.",
    student: "You see the customer’s phone number, and the job is in your schedule.",
  },
  {
    name: "Under way",
    status: "in_progress",
    customer: "The student has checked in. You see the time they started.",
    student: "You checked in. Check out when the work is finished.",
  },
  {
    name: "Done",
    status: "completed",
    customer: "You pay, and you can rate the work.",
    student: "Our team pays you after the customer has paid in full.",
  },
];

function View({ who, stage, isStudent = false }: { who: string; stage: Stage; isStudent?: boolean }) {
  const isHidden = isStudent && stage.status === "requested";
  return (
    <div className="grid content-start gap-4">
      <h3 className="text-xl font-bold sm:text-2xl">{who}</h3>
      {isHidden ? (
        <div className="grid min-h-32 place-content-center rounded-ticket border-2 border-dashed border-current/50 p-4 text-center">
          No job to see yet
        </div>
      ) : (
        <ExampleTicket status={stage.status} isStudent={isStudent} />
      )}
      <p aria-live="polite" aria-atomic="true" className="min-h-14 max-w-prose text-lg">
        <span className="sr-only">{who}: </span>
        {isStudent ? stage.student : stage.customer}
      </p>
    </div>
  );
}

export function ExampleTicket({ status, isStudent = false }: { status: BookingStatus; isStudent?: boolean }) {
  return (
    <div className="text-ink">
      <Ticket
        startsAt={START}
        title="Home tutoring"
        headingLevel="p"
        status={bookingStatus(status, isStudent)}
        isUpcoming={status !== "completed"}
      >
        <p>2 hours, Baneshwor</p>
      </Ticket>
    </div>
  );
}

/** One example booking, moved by the visitor and seen from both sides at once. */
export function JobWalkthrough() {
  const [current, setCurrent] = useState(0);
  const stage = STAGES[current] ?? STAGES[0];
  return (
    <div className="grid gap-8">
      <div
        role="group"
        aria-label="Stage of the example booking"
        className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-0 sm:border-b-2 sm:border-dashed sm:border-current/50"
      >
        {STAGES.map(({ name }, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={index === current}
            onClick={() => setCurrent(index)}
            className="min-h-14 rounded-button border border-current/50 px-3 text-lg font-semibold transition-colors last:col-span-2 hover:bg-current/10 aria-pressed:border-marigold aria-pressed:bg-marigold aria-pressed:text-on-marigold forced-colors:aria-pressed:underline forced-colors:aria-pressed:decoration-4 sm:rounded-b-none sm:border-0 sm:last:col-span-1"
          >
            {name}
          </button>
        ))}
      </div>
      <div className="grid gap-10 md:grid-cols-2">
        <View who="The customer sees" stage={stage} />
        <View who="The student sees" stage={stage} isStudent />
      </div>
      <p className="text-sm">An example, not a real booking.</p>
    </div>
  );
}
