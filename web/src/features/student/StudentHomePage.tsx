import type { BookingStatus } from "../../api/types";
import { useApi } from "../../api/hooks";
import { Alert } from "../../components/Alert";
import { LinkButton } from "../../components/Button";
import { Page, Section, TicketList } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { BookingTicket } from "../shared/BookingTicket";

const SECTIONS: { title: string; status: BookingStatus; empty: string }[] = [
  { title: "Working now", status: "in_progress", empty: "You are not checked in anywhere." },
  { title: "Offered to you", status: "assigned", empty: "No offers are waiting for an answer." },
  { title: "Upcoming", status: "accepted", empty: "No confirmed gigs yet." },
];

function VerificationReminder() {
  const { data } = useApi("/kyc/status/");
  if (!data || data.status === "approved" || data.status === "pending") return null;
  return (
    <Alert tone="warning">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>Get verified before you can take work.</p>
        <LinkButton to="/verification">Finish verification</LinkButton>
      </div>
    </Alert>
  );
}

export function StudentHomePage() {
  return (
    <Page
      title="Your work"
      actions={
        <LinkButton to="/student/shifts" variant="secondary">
          Find shifts
        </LinkButton>
      }
    >
      <VerificationReminder />
      {SECTIONS.map(({ title, status, empty }) => (
        <Section key={status} title={title}>
          <PagedList path="/bookings/" query={{ status }} label={title} empty={empty} pageParam={status}>
            {(gigs) => (
              <TicketList>
                {gigs.map((gig) => (
                  <li key={gig.id}>
                    <BookingTicket booking={gig} isStudent />
                  </li>
                ))}
              </TicketList>
            )}
          </PagedList>
        </Section>
      ))}
    </Page>
  );
}
