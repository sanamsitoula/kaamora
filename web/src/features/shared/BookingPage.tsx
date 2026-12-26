import { useApi } from "../../api/hooks";
import type { Booking } from "../../api/types";
import { useUser } from "../../auth/context";
import { Facts, Page, Section } from "../../components/layout";
import { NotFound } from "../../components/NotFound";
import { QueryView } from "../../components/states";
import { formatPaisa } from "../../lib/money";
import { formatPlace } from "../../lib/place";
import { formatRange } from "../../lib/time";
import { useIdParam } from "../../routes/useIdParam";
import { BookingTicket } from "./BookingTicket";
import { BookingTimeline } from "./BookingTimeline";
import { CustomerActions } from "./CustomerActions";
import { StudentActions } from "./StudentActions";

type Person = Booking["customer"];

function describePerson(person: Person | null, isContactOver: boolean) {
  if (!person) return "Not chosen yet";
  if (person.phone) {
    return (
      <>
        {person.full_name},{" "}
        <a href={`tel:${person.phone}`} className="underline underline-offset-4">
          {person.phone}
        </a>
      </>
    );
  }
  return isContactOver ? person.full_name : `${person.full_name} (phone shown once confirmed)`;
}

function BookingFacts({ booking, isStudent }: { booking: Booking; isStudent: boolean }) {
  const isOver = booking.status === "completed" || booking.status === "cancelled";
  return (
    <Facts
      items={[
        ["When (Nepal time)", formatRange(booking.starts_at, booking.ends_at)],
        ["Where", formatPlace(booking)],
        ["Address", booking.address || isOver ? null : "Shown once you accept the gig"],
        [
          isStudent ? "Customer" : "Student",
          describePerson(isStudent ? booking.customer : booking.student, isOver),
        ],
        ["Your pay", booking.payout_paisa === null ? null : formatPaisa(booking.payout_paisa)],
        ["Agreed price", booking.price_paisa === null ? null : formatPaisa(booking.price_paisa)],
        ["Amount due", booking.due_paisa === null ? null : formatPaisa(booking.due_paisa)],
        ["Received so far", booking.paid_paisa === null ? null : formatPaisa(booking.paid_paisa)],
        ["Home visit", booking.is_home_visit ? "Yes" : "No"],
        ["Notes", booking.notes],
      ]}
    />
  );
}

export function BookingPage() {
  const id = useIdParam();
  const isStudent = useUser().role === "student";
  const query = useApi("/bookings/{id}/", { path: { id: id ?? 0 } }, { enabled: id !== null });

  if (id === null) return <NotFound />;
  return (
    <Page title={isStudent ? "Gig" : "Booking"} isTitleHidden>
      <QueryView query={query}>
        {(booking) => (
          <>
            <BookingTicket booking={booking} isStudent={isStudent} isHeading />
            {isStudent ? <StudentActions booking={booking} /> : <CustomerActions booking={booking} />}
            <Section title="Details">
              <BookingFacts booking={booking} isStudent={isStudent} />
            </Section>
            <Section title="Progress">
              <BookingTimeline events={booking.events} isStudent={isStudent} />
            </Section>
          </>
        )}
      </QueryView>
    </Page>
  );
}
