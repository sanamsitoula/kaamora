import { useEffect, useState } from "react";

const TICK_MS = 30_000;

/** The current time, refreshed often enough for buttons that open at a set time. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export const isPast = (iso: string, now: number) => new Date(iso).getTime() <= now;
