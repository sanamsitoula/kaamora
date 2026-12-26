import { LinkButton } from "./Button";
import { Page } from "./layout";

export function NotFound() {
  return (
    <Page title="Page not found" intro="The link may be old, or the page may have moved.">
      <div>
        <LinkButton to="/">Go to your home page</LinkButton>
      </div>
    </Page>
  );
}
