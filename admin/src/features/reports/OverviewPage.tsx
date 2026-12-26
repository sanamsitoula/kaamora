import { Link } from "react-router";

import { useApi } from "../../api/hooks";
import type { Reconciliation } from "../../api/types";
import { Alert } from "../../components/Alert";
import { Page, Section } from "../../components/layout";
import { QueryView } from "../../components/states";
import { formatPaisa } from "../../lib/money";

const COUNTS = [
  ["pending_kyc", "Verifications to review", "/kyc"],
  ["unassigned_bookings", "Bookings without a student", "/bookings?status=requested"],
  ["open_disputes", "Open disputes", "/disputes?status=open"],
  ["pending_payouts", "Payouts to pay", "/payouts?status=pending"],
  ["active_bookings", "Active bookings", "/bookings"],
  ["open_shifts", "Open shifts", "/shifts?status=open"],
  ["completed_bookings", "Completed bookings", "/bookings?status=completed"],
] as const;

const MONEY = [
  ["billed_paisa", "Billed for finished work"],
  ["received_paisa", "Received, less refunds"],
  ["receivable_paisa", "Still to collect"],
  ["prepaid_paisa", "Paid ahead of the work"],
  ["refunds_owed_paisa", "Refunds owed"],
  ["commission_paisa", "Commission"],
  ["payouts_paid_paisa", "Payouts paid"],
  ["payouts_pending_paisa", "Payouts to pay"],
  ["cash_held_paisa", "Cash held"],
] as const satisfies readonly (readonly [keyof Reconciliation, string])[];

function Exceptions({ items }: { items: Reconciliation["exceptions"] }) {
  if (items.length === 0) return null;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <li key={`${item.subject}-${item.id}-${item.problem}`} className="flex flex-wrap gap-x-4 py-2">
          {item.subject === "booking" ? (
            <Link to={`/bookings/${item.id}`} className="font-semibold underline underline-offset-4">
              Booking {item.id}
            </Link>
          ) : (
            <span className="font-semibold">Shift {item.id}</span>
          )}
          <span>{item.problem}</span>
        </li>
      ))}
    </ul>
  );
}

function MoneyReport({ report }: { report: Reconciliation }) {
  return (
    <>
      {report.is_balanced ? (
        <Alert tone="success">The books balance.</Alert>
      ) : (
        <Alert tone="danger">The books do not balance. Check the items below before paying anyone.</Alert>
      )}
      <Exceptions items={report.exceptions} />
      <dl className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
        {MONEY.map(([key, label]) => (
          <div key={key} className="flex items-baseline justify-between gap-4 border-b border-line py-2">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="font-bold tabular-nums">{formatPaisa(report[key])}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function OverviewPage() {
  const summary = useApi("/ops/reports/summary/");
  const reconciliation = useApi("/ops/reports/reconciliation/");
  return (
    <Page title="Overview">
      <Section title="Needs attention">
        <QueryView query={summary}>
          {(counts) => (
            <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
              {COUNTS.map(([key, label, to]) => (
                <li key={key} className="border-b border-line">
                  <Link to={to} className="flex min-h-12 items-center justify-between gap-4 hover:underline">
                    <span>{label}</span>
                    <strong className="text-2xl tabular-nums">{counts[key]}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Section>
      <Section title="Reconciliation">
        <QueryView query={reconciliation}>{(report) => <MoneyReport report={report} />}</QueryView>
      </Section>
    </Page>
  );
}
