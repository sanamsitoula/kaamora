import { useEffect, useRef, useState } from "react";

import { API_URL } from "../api/config";
import { ApiError, toApiError } from "../api/errors";
import { ErrorAlert } from "./Alert";
import { Button } from "./Button";

interface FileLink {
  url: string;
  expires_in: number;
}

const SECOND_MS = 1_000;

/** Only ever open files served by our own API, whatever the response says. */
function checkedUrl(link: FileLink): string {
  const url = URL.canParse(link.url) ? new URL(link.url) : null;
  if (url?.origin !== new URL(API_URL).origin) throw new ApiError("That document link is not valid.");
  return url.href;
}

/**
 * Two steps on purpose: the signed link is made on request, then opened by a
 * real link, which pop-up blockers leave alone. It disappears when it expires.
 */
export function DocumentLink({ name, getLink }: { name: string; getLink: () => Promise<FileLink> }) {
  const [url, setUrl] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const anchor = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!url) return;
    anchor.current?.focus();
    const timer = setTimeout(() => setUrl(null), expiresIn * SECOND_MS);
    return () => clearTimeout(timer);
  }, [url, expiresIn]);

  const prepare = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const link = await getLink();
      setUrl(checkedUrl(link));
      setExpiresIn(link.expires_in);
    } catch (failure) {
      setError(toApiError(failure));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      {url ? (
        <a
          ref={anchor}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center px-2 font-semibold text-primary underline underline-offset-4"
        >
          Open {name} in a new tab
        </a>
      ) : (
        <Button
          variant="quiet"
          size="small"
          aria-label={`View ${name}`}
          busyLabel={isBusy && "Preparing…"}
          onClick={() => void prepare()}
        >
          View
        </Button>
      )}
      <ErrorAlert error={error} />
    </>
  );
}
