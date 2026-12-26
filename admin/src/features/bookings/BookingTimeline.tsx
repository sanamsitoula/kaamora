import type { BookingEvent, BookingStatus } from "../../api/types";
import { BOOKING_STATUS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";

export function BookingTimeline({ events }: { events: readonly BookingEvent[] }) {
  return (
    <ol className="ml-2 border-l-2 border-dashed border-line">
      {events.map((event) => (
        <li key={`${event.created_at}-${event.to_status}`} className="relative pb-4 pl-5 last:pb-0">
          <span aria-hidden="true" className="absolute top-1.5 -left-[7px] size-3 rounded-full bg-primary" />
          <p className="font-semibold">
            {BOOKING_STATUS[event.to_status as BookingStatus].label}
          </p>
          <time dateTime={event.created_at} className="text-sm text-ink-muted tabular-nums">
            {formatDateTime(event.created_at)}
          </time>
          {event.note && <p className="mt-1 whitespace-pre-line">{event.note}</p>}
        </li>
      ))}
    </ol>
  );
}
