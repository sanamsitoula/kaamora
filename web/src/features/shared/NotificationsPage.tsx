import { useApiMutation } from "../../api/hooks";
import { ErrorAlert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Page } from "../../components/layout";
import { PagedList } from "../../components/PagedList";
import { formatDateTime } from "../../lib/time";

export function NotificationsPage() {
  const readAll = useApiMutation("post", "/notifications/read-all/");
  return (
    <Page
      title="Notifications"
      actions={
        <Button
          variant="secondary"
          onClick={() => readAll.mutate({})}
          busyLabel={readAll.isPending && "Marking…"}
        >
          Mark all as read
        </Button>
      }
    >
      <ErrorAlert error={readAll.error} />
      <PagedList path="/notifications/" label="Notifications" empty="No notifications yet.">
        {(items) => (
          <ul className="divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item.id} className="grid gap-1 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold">{item.title}</h2>
                  {item.read_at === null && (
                    <span className="rounded-full bg-marigold px-2 text-sm font-semibold text-on-marigold">
                      New
                    </span>
                  )}
                </div>
                {item.body && <p className="whitespace-pre-line">{item.body}</p>}
                <time dateTime={item.created_at} className="text-sm text-ink-muted tabular-nums">
                  {formatDateTime(item.created_at)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </PagedList>
    </Page>
  );
}
