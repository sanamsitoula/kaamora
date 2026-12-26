import { useApi } from "../../api/hooks";
import { Page } from "../../components/layout";
import { NotFound } from "../../components/NotFound";
import { QueryView } from "../../components/states";
import { useIdParam } from "../../routes/useIdParam";
import { BookingForm } from "./BookingForm";

export function BookServicePage() {
  const id = useIdParam();
  const services = useApi("/catalog/services/");
  const zones = useApi("/catalog/zones/");
  const profile = useApi("/profiles/customer/");
  const service = services.data?.find((item) => item.id === id);

  if (services.data && !service) return <NotFound />;
  return (
    <Page title={service?.name ?? "Book a service"} intro={service?.description}>
      <QueryView query={services}>
        {() => (
          <QueryView query={zones}>
            {(zoneList) => (
              <QueryView query={profile}>
                {(saved) =>
                  service && <BookingForm service={service} zones={zoneList} saved={saved} />
                }
              </QueryView>
            )}
          </QueryView>
        )}
      </QueryView>
    </Page>
  );
}
