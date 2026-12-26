import { Link } from "react-router";

import { useApi } from "../../api/hooks";
import type { Service } from "../../api/types";
import { Empty, QueryView } from "../../components/states";
import { formatPaisa } from "../../lib/money";
import { formatDuration } from "../../lib/time";
import { useCanBook } from "./useCanBook";

function PriceRow({ service, canBook }: { service: Service; canBook: boolean }) {
  return (
    <li className="relative flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-dashed border-control py-4">
      <div className="min-w-0">
        <h3 className="text-xl font-semibold">
          {canBook ? (
            <Link
              to={`/customer/services/${service.id}`}
              className="underline-offset-4 after:absolute after:inset-0 hover:underline"
            >
              {service.name}
            </Link>
          ) : (
            service.name
          )}
        </h3>
        <p className="text-ink-muted">
          {service.category_name}. From {formatDuration(service.min_duration_minutes ?? 0)}
          {service.is_home_visit ? ", at your home" : ""}.
        </p>
      </div>
      <p className="text-xl font-semibold tabular-nums">{formatPaisa(service.hourly_rate_paisa)} an hour</p>
    </li>
  );
}

/** Live services and rates. Choosing one leads to its booking form, by way of customer sign-in. */
export function PriceList() {
  const query = useApi("/catalog/services/");
  const canBook = useCanBook();
  return (
    <QueryView query={query}>
      {(services) =>
        services.length === 0 ? (
          <Empty title="No services are open for booking right now." />
        ) : (
          <ul className="border-b border-dashed border-control">
            {services.map((service) => (
              <PriceRow key={service.id} service={service} canBook={canBook} />
            ))}
          </ul>
        )
      }
    </QueryView>
  );
}

export function AreaList() {
  const query = useApi("/catalog/zones/");
  return (
    <QueryView query={query}>
      {(zones) =>
        zones.length === 0 ? (
          <Empty title="No areas are open yet." />
        ) : (
          <ul className="flex flex-wrap gap-x-[0.5em] text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl lg:text-8xl">
            {zones.map((zone) => (
              <li key={zone.id} className="min-w-0 wrap-anywhere">{zone.name}</li>
            ))}
          </ul>
        )
      }
    </QueryView>
  );
}
