import { useNavigate } from "react-router";

import { useApi, useApiMutation } from "../../api/hooks";
import { ErrorAlert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Facts, Page, Section } from "../../components/layout";
import { NotFound } from "../../components/NotFound";
import { QueryView } from "../../components/states";
import { formatPlace } from "../../lib/place";
import { formatRange } from "../../lib/time";
import { useIdParam } from "../../routes/useIdParam";
import { ShiftTicket } from "../shared/ShiftTicket";

export function ShiftPage() {
  const id = useIdParam();
  const navigate = useNavigate();
  const query = useApi("/shifts/{id}/", { path: { id: id ?? 0 } }, { enabled: id !== null });
  const apply = useApiMutation("post", "/shifts/{id}/apply/");

  if (id === null) return <NotFound />;
  return (
    <Page title="Shift" isTitleHidden>
      <QueryView query={query}>
        {(shift) => (
          <>
            <ShiftTicket shift={shift} isHeading />
            <div className="grid justify-items-start gap-3">
              <Button
                busyLabel={apply.isPending && "Applying…"}
                onClick={() =>
                  apply.mutate({ path: { id } }, { onSuccess: () => void navigate("/student/applications") })
                }
              >
                Apply for this shift
              </Button>
              <ErrorAlert error={apply.error} />
            </div>
            <Section title="Details">
              <Facts
                items={[
                  ["When (Nepal time)", formatRange(shift.starts_at, shift.ends_at)],
                  ["Where", formatPlace(shift)],
                  ["Address", shift.address ? null : "Shown once the business confirms you"],
                  ["Home visit", shift.is_home_visit ? "Yes" : "No"],
                  ["About the work", shift.description],
                ]}
              />
            </Section>
          </>
        )}
      </QueryView>
    </Page>
  );
}
