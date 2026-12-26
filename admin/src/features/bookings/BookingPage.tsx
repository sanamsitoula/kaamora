import { useApi } from "../../api/hooks";
import type { Booking } from "../../api/types";
import { Facts, Page, Section } from "../../components/layout";
import { NotFound } from "../../components/NotFound";
import { QueryView } from "../../components/states";
import { Ticket } from "../../components/Ticket";
import { formatPaisa } from "../../lib/money";
import { BOOKING_STATUS } from "../../lib/status";
import { formatDuration, formatRange } from "../../lib/time";
import { useIdParam } from "../../routes/useIdParam";
import { BookingActions } from "./BookingActions";
import { BookingTimeline } from "./BookingTimeline";
import { Candidates } from "./Candidates";

const FINISHED = new Set<Booking["status"]>(["completed", "cancelled"]);

const money = (paisa: number | null) => (paisa === null ? null : formatPaisa(paisa));

const contact = (person: Booking["student"]) =>
  person && [person.full_name, person.phone].filter(Boolean).join(", ");

function BookingDetail({ booking }: { booking: Booking }) {
  return (
    <>
      <Ticket
        headingLevel="h1"
        startsAt={booking.starts_at}
        title={`Booking ${booking.id}: ${booking.service_name}`}
        status={BOOKING_STATUS[booking.status]}
        isUpcoming={!FINISHED.has(booking.status)}
        money={money(booking.due_paisa) ?? undefined}
      >
        {[booking.address, booking.zone_name].filter(Boolean).join(", ")} ·{" "}
        {formatDuration(booking.duration_minutes)}
      </Ticket>
      <BookingActions booking={booking} />
      {booking.status === "requested" && (
        <Section title="Students who are free">
          <Candidates bookingId={booking.id} />
        </Section>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Section title="Details">
          <Facts
            items={[
              ["When (Nepal time)", formatRange(booking.starts_at, booking.ends_at)],
              ["Home visit", booking.is_home_visit ? "Yes" : "No"],
              ["Customer", contact(booking.customer)],
              ["Student", contact(booking.student) ?? "Nobody yet"],
              ["Agreed price", money(booking.price_paisa)],
              ["Amount due", money(booking.due_paisa)],
              ["Received so far", money(booking.paid_paisa)],
              ["Student payout", money(booking.payout_paisa)],
              ["Notes", booking.notes],
            ]}
          />
        </Section>
        <Section title="Progress">
          <BookingTimeline events={booking.events} />
        </Section>
      </div>
    </>
  );
}

export function BookingPage() {
  const id = useIdParam();
  const query = useApi("/ops/bookings/{id}/", { path: { id: id ?? 0 } }, { enabled: id !== null });
  if (id === null) return <NotFound />;
  return (
    <Page title={`Booking ${id}`} isTitleHidden>
      <QueryView query={query}>{(booking) => <BookingDetail booking={booking} />}</QueryView>
    </Page>
  );
}
