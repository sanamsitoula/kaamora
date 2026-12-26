import { Alert } from "../../components/Alert";
import { Page, Section } from "../../components/layout";
import { Blank, Contact, Document } from "./parts";

const RULES: [title: string, rules: string[]][] = [
  [
    "Accounts",
    [
      "Each phone number has one account of one type.",
      "Give true details. Our team may refuse or suspend an account that does not.",
      "Do not share your sign-in codes or let anyone else work under your name.",
    ],
  ],
  [
    "Home bookings",
    [
      "The price shown when you book is the price of the booking.",
      "A customer can cancel without charge before the start time.",
      "Only verified students aged 18 or older may work in a home.",
    ],
  ],
  [
    "Business shifts",
    [
      "Only verified businesses may post shifts, at or above the minimum hourly pay we allow.",
      "A business can cancel a shift until it starts or a student checks in.",
      "Wages follow the minutes worked within the shift. Commission is added to the total.",
    ],
  ],
  [
    "Payment",
    [
      "Payments and payouts are recorded by our team with their method and reference.",
      "A student is paid after the work is finished and paid for in full.",
      "When a problem is reported, our team may change what is charged and what is paid out.",
    ],
  ],
];

export function TermsPage() {
  return (
    <Document>
      <Page title="Terms of use">
        <Alert tone="warning">
          <strong>Draft, pending legal review.</strong> This page describes how the service works today. It is not final
          and is not yet a contract.
        </Alert>
        {RULES.map(([title, rules]) => (
          <Section key={title} title={title}>
            <ul className="grid list-disc gap-2 pl-5">
              {rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </Section>
        ))}
        <Section title="Still to be written by a lawyer">
          <ul className="grid gap-2">
            <li>
              <Blank>whether students are employees or independent workers</Blank>
            </li>
            <li>
              <Blank>responsibility for injury, damage and loss</Blank>
            </li>
            <li>
              <Blank>the lowest age for each kind of work</Blank>
            </li>
            <li>
              <Blank>which law and courts apply</Blank>
            </li>
            <li>
              <Blank>how changes to these terms are announced</Blank>
            </li>
          </ul>
        </Section>
        <Section title="Contact">
          <Contact />
        </Section>
      </Page>
    </Document>
  );
}
