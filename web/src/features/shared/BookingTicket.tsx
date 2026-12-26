import type { Booking } from "../../api/types";
import { Ticket } from "../../components/Ticket";
import { formatPaisa } from "../../lib/money";
import { formatPlace } from "../../lib/place";
import { bookingStatus } from "../../lib/status";
import { formatDuration } from "../../lib/time";

const FINISHED = new Set<Booking["status"]>(["completed", "cancelled"]);

export function BookingTicket({
  booking,
  isStudent,
  isHeading = false,
}: {
  booking: Booking;
  isStudent: boolean;
  /** At the top of its own page the ticket carries the h1 and no link. */
  isHeading?: boolean;
}) {
  const money = isStudent ? booking.payout_paisa : booking.price_paisa;
  const base = isStudent ? "/student/gigs" : "/customer/bookings";
  return (
    <Ticket
      startsAt={booking.starts_at}
      title={booking.service_name}
      status={bookingStatus(booking.status, isStudent)}
      isUpcoming={!FINISHED.has(booking.status)}
      money={money === null ? undefined : formatPaisa(money)}
      {...(isHeading ? { headingLevel: "h1" } : { to: `${base}/${booking.id}` })}
    >
      {formatPlace(booking)} · {formatDuration(booking.duration_minutes)}
    </Ticket>
  );
}
