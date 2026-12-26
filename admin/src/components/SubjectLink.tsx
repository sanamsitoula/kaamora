import { Link } from "react-router";

/** What money or a dispute is about. Only bookings have a page of their own. */
export function SubjectLink({ booking, shift }: { booking: number | null; shift: number | null }) {
  if (booking === null) return <>Shift {shift}</>;
  return (
    <Link to={`/bookings/${booking}`} className="font-semibold text-primary underline underline-offset-4">
      Booking {booking}
    </Link>
  );
}
