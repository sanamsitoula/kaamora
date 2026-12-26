import { Link } from "react-router";

import { useApi } from "../../api/hooks";
import type { Service } from "../../api/types";
import { Page, Section } from "../../components/layout";
import { Empty, QueryView } from "../../components/states";
import { formatPaisa } from "../../lib/money";
import { formatDuration } from "../../lib/time";

function byCategory(services: readonly Service[]): [string, Service[]][] {
  const names = [...new Set(services.map((service) => service.category_name))];
  return names.map((name) => [name, services.filter((service) => service.category_name === name)]);
}

function ServiceRow({ service }: { service: Service }) {
  return (
    <li className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4">
      <div className="min-w-0">
        <h3 className="text-lg font-bold">
          <Link
            to={`/customer/services/${service.id}`}
            className="underline-offset-4 after:absolute after:inset-0 hover:underline"
          >
            {service.name}
          </Link>
        </h3>
        {service.description && <p className="max-w-prose">{service.description}</p>}
        <p className="text-sm text-ink-muted">
          From {formatDuration(service.min_duration_minutes ?? 0)}
          {service.is_home_visit ? ", at your home" : ""}
        </p>
      </div>
      <p className="font-bold tabular-nums">{formatPaisa(service.hourly_rate_paisa)} an hour</p>
    </li>
  );
}

export function ServicesPage() {
  const query = useApi("/catalog/services/");
  return (
    <Page title="Book a service" intro="Choose what you need. You see the price before you book.">
      <QueryView query={query}>
        {(services) =>
          services.length === 0 ? (
            <Empty title="No services are open for booking right now." />
          ) : (
            byCategory(services).map(([category, items]) => (
              <Section key={category} title={category}>
                <ul className="divide-y divide-line border-y border-line">
                  {items.map((service) => (
                    <ServiceRow key={service.id} service={service} />
                  ))}
                </ul>
              </Section>
            ))
          )
        }
      </QueryView>
    </Page>
  );
}
