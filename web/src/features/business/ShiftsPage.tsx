import { LinkButton } from "../../components/Button";
import { Page, TicketList } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { ShiftTicket } from "../shared/ShiftTicket";

export function ShiftsPage() {
  return (
    <Page
      title="Shifts"
      actions={
        <LinkButton to="/business/jobs" variant="secondary">
          Post from a job
        </LinkButton>
      }
    >
      <PagedList
        path="/business/shifts/"
        label="Shifts"
        empty={<Empty title="No shifts yet">Open one of your jobs to post its first shift.</Empty>}
      >
        {(shifts) => (
          <TicketList>
            {shifts.map((shift) => (
              <li key={shift.id}>
                <ShiftTicket shift={shift} to={`/business/shifts/${shift.id}`} />
              </li>
            ))}
          </TicketList>
        )}
      </PagedList>
    </Page>
  );
}
