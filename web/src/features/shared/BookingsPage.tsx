import { useSearchParams } from "react-router";

import type { BookingStatus } from "../../api/types";
import { useUser } from "../../auth/context";
import { LinkButton } from "../../components/Button";
import { SelectField } from "../../components/fields";
import { Page, TicketList } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { bookingStatus } from "../../lib/status";
import { BookingTicket } from "./BookingTicket";

const STATUSES: BookingStatus[] = [
  "requested",
  "assigned",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
];

function NoBookings({ isStudent, isFiltered }: { isStudent: boolean; isFiltered: boolean }) {
  if (isFiltered) return <Empty title="Nothing with this status." />;
  return isStudent ? (
    <Empty title="No gigs yet">
      Gigs appear here when operations offer you one. Keep your availability up to date.
    </Empty>
  ) : (
    <Empty title="No bookings yet">
      <LinkButton to="/customer/services" variant="quiet">
        See what students can help with
      </LinkButton>
    </Empty>
  );
}

/** Every booking a customer made, or every gig a student was given. */
export function BookingsPage() {
  const isStudent = useUser().role === "student";
  const [params, setParams] = useSearchParams();
  const status = STATUSES.find((value) => value === params.get("status"));

  return (
    <Page
      title={isStudent ? "All gigs" : "My bookings"}
      actions={!isStudent && <LinkButton to="/customer/services">Book a service</LinkButton>}
    >
      <div className="max-w-xs">
        <SelectField
          label="Show"
          aria-required={false}
          value={status ?? ""}
          placeholder="Every status"
          options={STATUSES.filter((value) => !isStudent || value !== "requested").map((value) => ({
            value,
            label: bookingStatus(value, isStudent).label,
          }))}
          onChange={({ target }) => setParams(target.value ? { status: target.value } : {})}
        />
      </div>
      <PagedList
        path="/bookings/"
        label={isStudent ? "Gigs" : "Bookings"}
        query={status ? { status } : {}}
        empty={<NoBookings isStudent={isStudent} isFiltered={status !== undefined} />}
      >
        {(bookings) => (
          <TicketList>
            {bookings.map((booking) => (
              <li key={booking.id}>
                <BookingTicket booking={booking} isStudent={isStudent} />
              </li>
            ))}
          </TicketList>
        )}
      </PagedList>
    </Page>
  );
}
