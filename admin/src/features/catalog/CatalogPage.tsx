import { Page, Section } from "../../components/layout";
import { NamedList } from "./NamedList";
import { ServiceList } from "./ServiceList";

export function CatalogPage() {
  return (
    <Page title="Catalog" intro="Nothing is deleted, because past work refers to it. Turn an item off to retire it.">
      <Section title="Services">
        <ServiceList />
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Categories">
          <NamedList kind="category" />
        </Section>
        <Section title="Areas">
          <NamedList kind="zone" />
        </Section>
      </div>
    </Page>
  );
}
