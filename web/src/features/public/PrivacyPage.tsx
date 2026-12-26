import { Alert } from "../../components/Alert";
import { Page, Section } from "../../components/layout";
import { Blank, Contact, Document } from "./parts";

const COLLECTED: [what: string, why: string][] = [
  ["Mobile number", "To sign you in with a code, and so the two people in a confirmed booking can reach each other."],
  ["Name and account type", "To show who is booking, working or hiring."],
  ["Addresses, areas and notes", "To tell the student where the work is and what is needed."],
  ["Date of birth, college, skills and free hours (students)", "To check that a student is an adult where the work needs it, and to offer suitable work."],
  ["Identity documents, such as citizenship certificate, student ID card or photo (students)", "To verify who you are before you take work."],
  ["Business name, registration number and documents, such as a registration or PAN certificate (businesses)", "To verify a business before it can post work."],
  ["Bookings, shifts, applications, check-in and check-out times", "To run the service and work out pay."],
  ["Payment and payout records", "To show what was paid, by which method and with which reference. We do not store card numbers."],
  ["Ratings, comments and problem reports", "To show how work went and to settle disputes."],
];

export function PrivacyPage() {
  return (
    <Document>
      <Page title="How we use your information">
        <Alert tone="warning">
          <strong>Draft, pending legal review.</strong> This page is not final and is not yet a legal notice.
        </Alert>
        <Section title="Who we are">
          <p>
            KaamSathi is a working name. <Blank>registered company name and address</Blank>
          </p>
        </Section>
        <Section title="What we keep, and why">
          <dl className="grid gap-4">
            {COLLECTED.map(([what, why]) => (
              <div key={what}>
                <dt className="font-semibold">{what}</dt>
                <dd>{why}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section title="Who can see it">
          <ul className="grid list-disc gap-2 pl-5">
            <li>The other person in a booking sees your name. Phone numbers are shown once the booking is confirmed.</li>
            <li>A business sees the name and college of students who apply for its shifts. It sees the phone number of each student it confirms.</li>
            <li>Operations staff can see accounts, bookings, payments and identity documents to run the service. Opening a document is recorded.</li>
            <li>
              Other companies that process data for us: <Blank>SMS, hosting and other providers</Blank>
            </li>
          </ul>
        </Section>
        <Section title="In your browser">
          <p>We set one cookie, which keeps you signed in. This website has no advertising or tracking cookies.</p>
        </Section>
        <Section title="How long we keep it">
          <p>
            <Blank>how long each kind of record is kept, and what remains after an account is deleted</Blank>
          </p>
        </Section>
        <Section title="Your choices">
          <p>You can correct your details and delete your account from your profile page.</p>
          <p>
            Your legal rights and how to complain: <Blank>rights under the law that applies</Blank>
          </p>
        </Section>
        <Section title="Contact">
          <Contact />
        </Section>
      </Page>
    </Document>
  );
}
