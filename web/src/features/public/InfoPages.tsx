import { Link } from "react-router";

import { LinkButton } from "../../components/Button";
import { Page, Section, useDocumentTitle } from "../../components/layout";
import { PortalDoors } from "../auth/PortalDoors";
import { JobWalkthrough } from "./JobWalkthrough";
import { Band, CommissionRate, Contact, Document, FactList, Ledger, Opening, WhoToPay } from "./parts";
import { AreaList, PriceList } from "./PriceList";

const inline = "underline underline-offset-4";

export function PublicServicesPage() {
  useDocumentTitle("Services and prices");
  return (
    <>
      <Opening title="Services and prices">
        Choose a service to book it. You sign in as a customer first, then see the full price for your time.
      </Opening>
      <Band title="Hourly rates today">
        <PriceList />
      </Band>
      <Band title="Areas open now" tone="surface">
        <AreaList />
      </Band>
    </>
  );
}

export function HowItWorksPage() {
  useDocumentTitle("How it works");
  return (
    <>
      <Opening title="How KaamSathi works">
        Customers and businesses post work. Verified students do it. Our team checks students and businesses,
        records payments and looks into problems.
      </Opening>
      <Band title="A booking, stage by stage" tone="brand" intro="Choose a stage.">
        <JobWalkthrough />
      </Band>
      <Band title="Where the money goes" tone="surface" isSplit>
        <FactList
          items={[
            ["The customer or business pays", <>By cash, bank transfer, eSewa or Khalti. Our team records each payment with its reference. <WhoToPay /></>],
            ["The student is paid", "After the work is finished and paid for in full. The student sees the amount before accepting the work."],
            ["We keep a commission", <>For home services it is inside the price you see. For business shifts it is added to the wages. <CommissionRate /></>],
          ]}
        />
      </Band>
      <Band title="Start here">
        <PortalDoors />
      </Band>
    </>
  );
}

export function SafetyPage() {
  useDocumentTitle("Safety");
  return (
    <>
      <Opening title="What we check, and what you should do">
        We check documents before a student can work or a business can post shifts. That lowers the risk. It cannot
        remove it.
      </Opening>
      <Band title="What a check covers">
        <Ledger
          sides={[
            [
              "What we check",
              <FactList
                key="yes"
                items={[
                  ["Every student", "Citizenship certificate, student ID card, date of birth and college."],
                  ["Every business", "Business name, registration number and registration certificate."],
                  ["Work at home", "The student must be 18 or older on the day of the work."],
                  ["Your documents", "Only you and our operations team can open them. Each time our team opens one, it is recorded."],
                ]}
              />,
            ],
            [
              "What we do not check",
              <FactList
                key="no"
                items={[
                  ["Customers", "We do not check who a customer is. They sign in with a phone number only."],
                  ["Police records", "Verification does not include a criminal record check."],
                  ["Skills", "We do not test how well a student does a job."],
                ]}
              />,
            ],
          ]}
        />
      </Band>
      <Band title="On the day" tone="surface" isSplit>
        <FactList
          items={[
            ["Check the name", "Ask for a student ID card and compare it with the name on the booking."],
            ["Keep work on KaamSathi", "Without a booking here, there is no record for our team to look at."],
            ["Never share a sign-in code", "Our team will never ask for it."],
            ["Leave if you feel unsafe", "Go somewhere safe first. In an emergency call the police on 100. Then report a problem from the booking."],
          ]}
        />
      </Band>
    </>
  );
}

export function AboutPage() {
  useDocumentTitle("About us");
  return (
    <>
      <Opening title="A work companion for students in Nepal">
        Kaam means work. Sathi means friend or companion. KaamSathi connects students who want paid work with people
        and businesses nearby who need it done.
      </Opening>
      <Band title="How we run it" isSplit>
        <FactList
          items={[
            ["People match the work", "Our operations team chooses the student for each home booking."],
            ["Prices are open", "Hourly rates are public, and students see their pay before they accept."],
            ["Attendance is recorded", "Check-in and check-out times decide what a shift pays."],
          ]}
        />
      </Band>
      <Band title="The company" tone="surface" isSplit>
        <Contact />
      </Band>
    </>
  );
}

export function ContactPage() {
  return (
    <Document>
      <Page title="Contact us" intro="For a problem with a booking or shift, report it from its own page. Our team then sees all the details.">
        <Section title="Report a problem with work">
          <div className="flex flex-wrap gap-3">
            <LinkButton to="/sign-in">Sign in to your account</LinkButton>
            <LinkButton to="/help" variant="secondary">
              Read common questions
            </LinkButton>
          </div>
          <p className="text-ink-muted">Sign in, open the booking or shift and choose “Report a problem”.</p>
        </Section>
        <Section title="Anything else">
          <Contact />
        </Section>
      </Page>
    </Document>
  );
}

export function DeleteAccountPage() {
  return (
    <Document>
      <Page title="Delete your account" intro="You can delete your account yourself on the website, once nothing is still open.">
        <Section title="How to do it">
          <ol className="grid list-decimal gap-2 pl-5">
            <li>
              <Link to="/sign-in" className={inline}>
                Sign in
              </Link>{" "}
              with your phone number.
            </li>
            <li>Open your profile.</li>
            <li>Choose “Delete account” and confirm.</li>
          </ol>
          <div>
            <LinkButton to="/profile">Open your profile</LinkButton>
          </div>
        </Section>
        <Section title="Before you start">
          <p>
            Finish or cancel open work first, and wait until payments, payouts and disputes are settled. Until then the
            account cannot be deleted. The page tells you what is still open.
          </p>
        </Section>
        <Section title="What happens to your information">
          <p>
            Your account details, free hours, messages and identity documents are removed, and addresses and notes are
            cleared from your bookings and jobs. Records of work and payments stay, linked to “Deleted user”. Text such
            as reviews, problem reports and messages already sent to others may remain, and may mention your name. This
            cannot be undone.
          </p>
          <p>
            <Link to="/privacy" className={inline}>
              How we use your information
            </Link>
          </p>
        </Section>
        <Section title="If you cannot sign in">
          <Contact />
        </Section>
      </Page>
    </Document>
  );
}
