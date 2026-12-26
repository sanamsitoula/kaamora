/**
 * Nepal is UTC+05:45 all year. Everything here shifts by that fixed offset and
 * then reads UTC fields, so the browser's own zone never matters.
 */
const MINUTE_MS = 60_000;
const OFFSET_MS = (5 * 60 + 45) * MINUTE_MS;
const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;
/** The API counts weekdays from Monday. */
export const WEEKDAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
] as const;

const two = (value: number) => String(value).padStart(2, "0");

export interface KathmanduParts {
  weekday: string;
  date: string;
  time: string;
  year: number;
}

export function kathmanduParts(iso: string): KathmanduParts {
  const local = new Date(new Date(iso).getTime() + OFFSET_MS);
  return {
    weekday: DAYS[local.getUTCDay()] ?? "",
    date: `${local.getUTCDate()} ${MONTHS[local.getUTCMonth()] ?? ""}`,
    time: `${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`,
    year: local.getUTCFullYear(),
  };
}

const currentYear = () => new Date(Date.now() + OFFSET_MS).getUTCFullYear();

/** `Sat 3 Jan, 10:00`, with the year added when it is not this year. */
export function formatDateTime(iso: string, thisYear = currentYear()): string {
  const { weekday, date, time, year } = kathmanduParts(iso);
  return `${weekday} ${date}${year === thisYear ? "" : ` ${year}`}, ${time}`;
}

/** Same day: `Sat 3 Jan, 10:00 to 12:00`. Across midnight both days are named. */
export function formatRange(startIso: string, endIso: string, thisYear = currentYear()): string {
  const start = kathmanduParts(startIso);
  const end = kathmanduParts(endIso);
  const isSameDay = start.date === end.date && start.year === end.year;
  return `${formatDateTime(startIso, thisYear)} to ${isSameDay ? end.time : formatDateTime(endIso, thisYear)}`;
}

/** Read a `datetime-local` value as Nepal time. Null when it is not a real moment. */
export function kathmanduInputToIso(value: string): string | null {
  const match = LOCAL_INPUT.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number, number, number, number, number,
  ];
  const instant = new Date(Date.UTC(year, month - 1, day, hour, minute) - OFFSET_MS);
  // Date.UTC rolls 31 Feb over to March; reject instead.
  return isoToKathmanduInput(instant.toISOString()) === value ? instant.toISOString() : null;
}

/** Fill a `datetime-local` input with Nepal time. */
export function isoToKathmanduInput(iso: string): string {
  return new Date(new Date(iso).getTime() + OFFSET_MS).toISOString().slice(0, 16);
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** `07:00:00` from the API becomes `07:00`. */
export const formatClock = (time: string) => time.slice(0, 5);
