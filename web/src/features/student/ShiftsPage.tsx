import { useSearchParams } from "react-router";

import { useApi } from "../../api/hooks";
import { SelectField } from "../../components/fields";
import { Page, TicketList } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { ShiftTicket } from "../shared/ShiftTicket";

export function ShiftsPage() {
  const [params, setParams] = useSearchParams();
  const zones = useApi("/catalog/zones/");
  const zone = zones.data?.find((item) => String(item.id) === params.get("zone"));

  return (
    <Page title="Find shifts" intro="Upcoming work from verified businesses.">
      <div className="max-w-xs">
        <SelectField
          label="Area"
          aria-required={false}
          value={zone?.id ?? ""}
          placeholder="Every area"
          options={(zones.data ?? []).map(({ id, name }) => ({ value: id, label: name }))}
          onChange={({ target }) => setParams(target.value ? { zone: target.value } : {})}
        />
      </div>
      <PagedList
        path="/shifts/"
        label="Shifts"
        query={zone ? { zone: zone.id } : {}}
        empty={<Empty title="No shifts right now">Try another area, or look again tomorrow.</Empty>}
      >
        {(shifts) => (
          <TicketList>
            {shifts.map((shift) => (
              <li key={shift.id}>
                <ShiftTicket shift={shift} to={`/student/shifts/${shift.id}`} />
              </li>
            ))}
          </TicketList>
        )}
      </PagedList>
    </Page>
  );
}
