import type { Shift } from "../../api/types";
import { Ticket } from "../../components/Ticket";
import { formatPaisa } from "../../lib/money";
import { formatPlace } from "../../lib/place";
import { SHIFT_STATUS, type StatusLabel } from "../../lib/status";
import { formatRange } from "../../lib/time";

export function ShiftTicket({
  shift,
  to,
  status = SHIFT_STATUS[shift.status],
  isUpcoming = shift.status === "open",
  isHeading = false,
}: {
  shift: Shift;
  to?: string;
  /** Replaces the shift's own status, for example with the student's application. */
  status?: StatusLabel;
  isUpcoming?: boolean;
  isHeading?: boolean;
}) {
  return (
    <Ticket
      startsAt={shift.starts_at}
      title={shift.job_title}
      status={status}
      isUpcoming={isUpcoming}
      money={`${formatPaisa(shift.hourly_pay_paisa)} an hour`}
      {...(to ? { to } : {})}
      {...(isHeading ? { headingLevel: "h1" } : {})}
    >
      <p>
        {shift.business_name}, {formatPlace(shift)}
      </p>
      <p>
        {formatRange(shift.starts_at, shift.ends_at)} · {shift.approved_count} of {shift.headcount}{" "}
        places filled
      </p>
    </Ticket>
  );
}
