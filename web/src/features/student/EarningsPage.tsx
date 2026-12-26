import type { Payout } from "../../api/types";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { Empty } from "../../components/states";
import { StatusBadge } from "../../components/StatusBadge";
import { formatPaisa } from "../../lib/money";
import { PAYMENT_METHODS, PAYOUT_STATUS } from "../../lib/status";
import { formatDateTime } from "../../lib/time";

function payoutDetail({ paid_at, method, reference, created_at }: Payout): string {
  if (!paid_at) return `Earned ${formatDateTime(created_at)}`;
  const how = method ? PAYMENT_METHODS[method] : "";
  return `Paid ${formatDateTime(paid_at)}${how && ` by ${how}`}${reference && `, reference ${reference}`}`;
}

export function EarningsPage() {
  return (
    <Page title="Earnings" intro="One line for each gig or shift you finished.">
      <PagedList
        path="/payouts/"
        label="Earnings"
        empty={<Empty title="No earnings yet">Your pay appears here after you finish some work.</Empty>}
      >
        {(payouts) => (
          <ul className="divide-y divide-line border-y border-line">
            {payouts.map((payout) => (
              <li key={payout.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                <div className="min-w-0">
                  <h2 className="font-bold">{payout.title}</h2>
                  <p className="text-sm text-ink-muted">{payoutDetail(payout)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge {...PAYOUT_STATUS[payout.status]} />
                  <span className="text-lg font-bold tabular-nums">{formatPaisa(payout.amount_paisa)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </PagedList>
    </Page>
  );
}
