import { Link } from "react-router";

import { useApi } from "../../api/hooks";
import { useUser } from "../../auth/context";
import { Page, Section } from "../../components/layout";
import { BusinessProfileForm } from "../business/BusinessProfileForm";
import { CustomerProfileForm } from "../customer/CustomerProfileForm";
import { StudentProfileForm } from "../student/StudentProfileForm";
import { DeleteAccount } from "./DeleteAccount";
import { NameForm } from "./NameForm";

export function ProfilePage() {
  const user = useUser();
  const kyc = useApi("/kyc/status/", {}, { enabled: user.role !== "customer" });
  const isNameLocked = kyc.data?.status === "pending" || kyc.data?.status === "approved";
  return (
    <Page title="Profile" intro={`Signed in with ${user.phone}.`}>
      <Section title="Your name">
        <NameForm user={user} isLocked={isNameLocked} />
      </Section>
      {user.role === "customer" && (
        <Section title="Usual address">
          <CustomerProfileForm />
        </Section>
      )}
      {user.role === "student" && (
        <Section title="About you">
          <StudentProfileForm />
        </Section>
      )}
      {user.role === "business" && (
        <Section title="Your business">
          <BusinessProfileForm />
        </Section>
      )}
      <Section title="Your information">
        <p>
          <Link to="/privacy" className="inline-flex min-h-12 items-center underline underline-offset-4">
            How we use your information
          </Link>
        </p>
        <DeleteAccount />
      </Section>
    </Page>
  );
}
