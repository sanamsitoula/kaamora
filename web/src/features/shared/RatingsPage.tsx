import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { formatDateTime } from "../../lib/time";

export function RatingsPage() {
  return (
    <Page title="Ratings" intro="What other people said after working with you.">
      <PagedList path="/reviews/" label="Ratings" empty="No ratings yet.">
        {(reviews) => (
          <ul className="divide-y divide-line border-y border-line">
            {reviews.map((review) => (
              <li key={review.id} className="grid gap-1 py-4">
                <h2 className="font-bold tabular-nums">{review.rating} out of 5</h2>
                {review.comment && <p className="whitespace-pre-line">{review.comment}</p>}
                <p className="text-sm text-ink-muted">
                  Booking {review.booking}, {formatDateTime(review.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </PagedList>
    </Page>
  );
}
