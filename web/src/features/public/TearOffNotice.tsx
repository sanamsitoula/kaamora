import { Link } from "react-router";

import { useApi } from "../../api/hooks";
import { Empty, QueryView } from "../../components/states";
import { formatPaisa } from "../../lib/money";
import { useCanBook } from "./useCanBook";

const MAX_STRIPS = 6;

/**
 * The paper notice that students put up around town, with strips to tear off. Each strip is a
 * live service, and pulling one starts a booking.
 */
export function TearOffNotice() {
  const query = useApi("/catalog/services/");
  const canBook = useCanBook();
  return (
    <section aria-labelledby="notice-title" className="text-ink">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-1 rounded-t-ticket bg-surface px-5 pt-6 pb-4 sm:px-8 sm:pt-8">
        <h2 id="notice-title" className="text-2xl font-bold sm:text-4xl">
          What do you need done?
        </h2>
        <Link to="/services" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
          All services and areas
        </Link>
      </div>
      <div className="min-h-52 has-[>[role=status]]:bg-surface has-[>[role=status]]:px-8">
      <QueryView query={query}>
        {(services) =>
          services.length === 0 ? (
            <div className="bg-surface p-5">
              <Empty title="No services are open for booking right now." />
            </div>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
              {services.slice(0, MAX_STRIPS).map((service) => (
                <li
                  key={service.id}
                  className="torn relative flex min-h-40 flex-col justify-between gap-3 border-t-2 border-r-2 border-dashed border-line bg-surface px-4 pt-4 pb-7 transition-transform duration-200 ease-out motion-safe:has-[a:hover]:translate-y-2 motion-safe:has-[a:hover]:rotate-1 sm:px-5 lg:min-h-52"
                >
                  <span className="text-lg leading-snug font-semibold sm:text-xl">
                    {canBook ? (
                      <Link
                        to={`/customer/services/${service.id}`}
                        className="after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-8 focus-visible:after:outline-info"
                      >
                        {service.name}
                      </Link>
                    ) : (
                      service.name
                    )}
                  </span>
                  <span className="tabular-nums">
                    <span className="block text-xl font-bold sm:text-2xl">{formatPaisa(service.hourly_rate_paisa)}</span>{" "}
                    an hour
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      </div>
    </section>
  );
}
