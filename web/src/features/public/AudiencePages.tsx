import type { ReactNode } from "react";

import type { SelfServiceRole } from "../../api/types";
import { LinkButton } from "../../components/Button";
import { useDocumentTitle } from "../../components/layout";
import { AttendanceExample, WeekExample } from "./examples";
import { Band, CommissionRate, FactList, Opening, Steps } from "./parts";
import { AreaList } from "./PriceList";
import { QuestionList } from "./QuestionList";
import { QUESTIONS } from "./questions";
import { TearOffNotice } from "./TearOffNotice";

interface Content {
  title: string;
  opening: string;
  action: string;
  stepsTitle: string;
  steps: readonly (readonly [string, string])[];
  factsTitle: string;
  facts: readonly (readonly [string, ReactNode])[];
}

const CONTENT: Record<SelfServiceRole, Content> = {
  customer: {
    title: "Get help at home from a verified student",
    opening: "Choose a service, a time and a length. You see the full price before you book.",
    action: "Sign in to book",
    stepsTitle: "From request to finished work",
    steps: [
      ["Book", "Choose the service, your area, the time and how long you need. Add notes for the student."],
      ["We find a student", "Our team offers the job to a verified student who is free. You get a message when one accepts."],
      ["The work", "The student checks in at the start and checks out at the end. You see both times."],
      ["Pay and rate", "Pay by cash, bank transfer, eSewa or Khalti. You can also rate the work."],
    ],
    factsTitle: "What you can count on",
    facts: [
      ["A fixed price", "The price is saved with your booking and does not change if our rates do."],
      ["Cancel before the start", "A booking cancelled before its start time costs nothing."],
      ["A person looks at problems", "Report a problem from the booking. Our team looks into it and can change what you pay."],
    ],
  },
  student: {
    title: "Paid work that fits around your classes",
    opening: "You see the time, the area and your pay before you accept. Turn down anything that does not suit you.",
    action: "Sign in to find work",
    stepsTitle: "How to start",
    steps: [
      ["Create your account", "Sign in with your phone number and choose the hours you are free."],
      ["Get verified", "Send photos of your citizenship certificate and student ID card. Our team checks them."],
      ["Take work", "Accept gigs we offer you, or apply for shifts at businesses."],
      ["Check in and check out", "Use the website on your phone. Your times are saved with the job."],
      ["Get paid", "When the customer or business has paid in full, our team pays you and records the reference."],
    ],
    factsTitle: "Before you sign up",
    facts: [
      ["Age", "Work in someone’s home is only for students aged 18 or older."],
      ["No clashes", "You cannot be given two jobs at the same time."],
      ["Your phone number", "A customer sees it only after you accept the booking. A business sees it only after it confirms you."],
    ],
  },
  business: {
    title: "Fill your next shift with verified students",
    opening: "Post the hours, the number of places and the hourly pay. Then confirm the applicants you want.",
    action: "Sign in to hire",
    stepsTitle: "How hiring works",
    steps: [
      ["Verify your business", "Send your business name, registration number and a photo of your registration certificate."],
      ["Post a job and its shifts", "Describe the work once, then add a shift for each date you need."],
      ["Choose students", "See each applicant’s name and college. Confirm as many as you have places for."],
      ["Run the shift", "Students check in and check out. You can mark someone who did not come."],
      ["Close and pay", "Close the shift after it ends. Its page shows wages, commission and the total."],
    ],
    factsTitle: "What it costs",
    facts: [
      ["Posting", "There is no charge for posting a shift."],
      ["Wages", "You set the hourly pay. It cannot be below the minimum we allow."],
      ["Commission", <>A percentage of the wages, added to the total for the shift. <CommissionRate /></>],
    ],
  },
};

function AudiencePage({
  audience,
  figure,
  children,
}: {
  audience: SelfServiceRole;
  figure: ReactNode;
  children?: ReactNode;
}) {
  const text = CONTENT[audience];
  useDocumentTitle(text.title);
  return (
    <>
      <Opening
        title={text.title}
        figure={figure}
        actions={
          <LinkButton to={`/${audience}/sign-in`} variant="ink">
            {text.action}
          </LinkButton>
        }
      >
        {text.opening}
      </Opening>
      <Band title={text.stepsTitle}>
        <Steps items={text.steps} />
      </Band>
      <Band title={text.factsTitle} tone="surface" isSplit>
        <FactList items={text.facts} />
      </Band>
      {children}
      <Band title="Questions" isSplit>
        <QuestionList items={QUESTIONS.filter(({ about }) => about === audience)} />
      </Band>
    </>
  );
}

export function ForCustomersPage() {
  return (
    <AudiencePage audience="customer" figure={<TearOffNotice />}>
      <Band title="Areas open now" tone="brand">
        <AreaList />
      </Band>
    </AudiencePage>
  );
}

export const ForStudentsPage = () => (
  <AudiencePage
    audience="student"
    figure={
      <div className="rounded-ticket border border-line bg-surface p-2 py-4 text-ink sm:p-8">
        <WeekExample />
      </div>
    }
  />
);
export const ForBusinessesPage = () => <AudiencePage audience="business" figure={<AttendanceExample />} />;
