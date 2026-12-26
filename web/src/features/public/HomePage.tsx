import { Navigate } from "react-router";

import { useAuth } from "../../auth/context";
import { homeFor } from "../../auth/home";
import { LinkButton } from "../../components/Button";
import { useDocumentTitle } from "../../components/layout";
import { PortalDoors } from "../auth/PortalDoors";
import { AttendanceExample, WeekExample } from "./examples";
import { JobWalkthrough } from "./JobWalkthrough";
import { Band, FactList, Ledger } from "./parts";
import { AreaList } from "./PriceList";
import { QuestionList } from "./QuestionList";
import { QUESTIONS } from "./questions";
import { TearOffNotice } from "./TearOffNotice";

const FIRST_QUESTIONS = QUESTIONS.filter(({ question }) =>
  ["How is the price worked out?", "What do I need to start?", "What does a shift cost?", "Why is there no password?"].includes(question),
);

function Hero() {
  return (
    <header className="bg-marigold text-on-marigold">
      <div className="mx-auto max-w-7xl px-4 pt-10 pb-14 md:pt-14 md:pb-20">
        <h1 className="text-[clamp(3.25rem,9.2vw,8.25rem)] leading-[0.92] font-extrabold tracking-[-0.03em]">
          Local work, done by verified students
        </h1>
        <div className="mt-6 mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-6 md:mb-14">
          <p className="max-w-xl text-lg sm:text-2xl sm:leading-snug">
            Book help for your home, find paid work around your classes, or fill a shift at your business.
          </p>
          <div className="flex flex-wrap gap-3">
            <LinkButton to="/for-students" variant="ink">
              Find student work
            </LinkButton>
            <LinkButton to="/for-businesses" variant="outline">
              Hire for a shift
            </LinkButton>
          </div>
        </div>
        <TearOffNotice />
      </div>
    </header>
  );
}

/** The name in the script it comes from. */
function Name() {
  return (
    <section aria-label="The name" className="overflow-hidden bg-marigold text-on-marigold">
      <div className="mx-auto max-w-7xl px-4 pt-16 pb-14 md:pt-24">
        <p lang="ne" className="text-[clamp(3.5rem,23vw,20rem)] leading-[1.15] font-extrabold whitespace-nowrap">
          काम साथी
        </p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <p className="max-w-lg text-xl sm:text-2xl">
            <span lang="ne">काम</span> means work. <span lang="ne">साथी</span> means friend.
          </p>
          <LinkButton to="/sign-in" variant="ink">
            Sign in or join
          </LinkButton>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { state } = useAuth();
  useDocumentTitle("Local work by verified students");
  if (state.status === "authenticated" && state.user.role !== "admin") {
    return <Navigate to={homeFor(state.user.role)} replace />;
  }
  return (
    <>
      <Hero />
      <Band title="Which one are you?">
        <PortalDoors />
      </Band>
      <Band title="Follow one booking from both sides" tone="brand">
        <JobWalkthrough />
      </Band>
      <Band
        title="Work that fits around your classes"
        intro="Tell us the hours you are free. You see the time, the area and your pay before you say yes."
      >
        <WeekExample />
        <LinkButton to="/for-students" variant="secondary" className="mt-8">
          See how students start
        </LinkButton>
      </Band>
      <section aria-label="Pay for the minutes worked" className="bg-marigold text-on-marigold">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16 md:py-28">
          <div>
            <h2 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">Pay for the minutes worked</h2>
            <p className="mt-4 text-lg sm:text-xl">
              Post a shift, confirm the students you want, and close it when it ends. The page adds up the time for you.
            </p>
            <LinkButton to="/for-businesses" variant="ink" className="mt-6">
              See how hiring works
            </LinkButton>
          </div>
          <AttendanceExample />
        </div>
      </section>
      <Band title="Know what a check covers">
        <Ledger
          sides={[
            [
              "We check",
              <FactList
                key="yes"
                items={[
                  ["Students", "Citizenship certificate and student ID card, before the first job."],
                  ["Businesses", "Business registration, before a shift can be posted."],
                  ["Age for home visits", "Only students aged 18 or older can work in a home."],
                ]}
              />,
            ],
            [
              "We do not check",
              <FactList
                key="no"
                items={[
                  ["Customers", "They sign in with a phone number. We do not check who they are."],
                  ["Police records", "Verification does not include a criminal record check."],
                  ["Skills", "We do not test how well a student does a job."],
                ]}
              />,
            ],
          ]}
        />
        <LinkButton to="/safety" variant="secondary" className="mt-8">
          Read about safety
        </LinkButton>
      </Band>
      <Band title="Areas open now" tone="brand">
        <AreaList />
      </Band>
      <Band title="Common questions" isSplit>
        <QuestionList items={FIRST_QUESTIONS} />
        <LinkButton to="/help" variant="secondary" className="mt-6">
          See all questions
        </LinkButton>
      </Band>
      <Name />
    </>
  );
}
