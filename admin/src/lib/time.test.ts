import { describe, expect, test } from "vitest";

import {
  formatDateTime,
  formatDuration,
  formatRange,
  isoToKathmanduInput,
  kathmanduInputToIso,
  kathmanduParts,
} from "./time";

describe("Asia/Kathmandu times", () => {
  test("the suite runs in a zone far from Nepal, so a leak of the browser zone would show", () => {
    expect(new Date("2026-01-03T00:00:00Z").getTimezoneOffset()).toBe(300);
  });

  test("shows a UTC instant 5 h 45 min later", () => {
    expect(formatDateTime("2026-01-03T04:15:00Z", 2026)).toBe("Sat 3 Jan, 10:00");
  });

  test("moves to the next day and year when Nepal has passed midnight", () => {
    expect(formatDateTime("2025-12-31T18:15:00Z", 2025)).toBe("Thu 1 Jan 2026, 00:00");
  });

  test("respects an offset that is not UTC", () => {
    expect(kathmanduParts("2026-01-03T10:00:00+05:45").time).toBe("10:00");
  });

  test("agrees with the browser's own time zone database", () => {
    const iso = "2026-07-14T20:31:00Z";
    const expected = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date(iso));
    expect(kathmanduParts(iso).time).toBe(expected);
  });

  test("shortens a range within one Nepal day and names both days across midnight", () => {
    expect(formatRange("2026-01-03T04:15:00Z", "2026-01-03T06:15:00Z", 2026)).toBe(
      "Sat 3 Jan, 10:00 to 12:00",
    );
    expect(formatRange("2026-01-03T17:15:00Z", "2026-01-03T19:15:00Z", 2026)).toBe(
      "Sat 3 Jan, 23:00 to Sun 4 Jan, 01:00",
    );
  });

  test("reads an input value as Nepal time, including one the browser's zone skips", () => {
    expect(kathmanduInputToIso("2026-01-03T10:00")).toBe("2026-01-03T04:15:00.000Z");
    expect(kathmanduInputToIso("2026-01-01T03:00")).toBe("2025-12-31T21:15:00.000Z");
    // 02:30 on this date does not exist in New York.
    expect(kathmanduInputToIso("2026-03-08T02:30")).toBe("2026-03-07T20:45:00.000Z");
  });

  test("round-trips", () => {
    expect(isoToKathmanduInput(kathmanduInputToIso("2026-10-05T23:59") ?? "")).toBe("2026-10-05T23:59");
  });

  test.each(["", "2026-01-03", "2026-02-31T10:00", "2026-01-03T25:00", "tomorrow"])(
    "rejects %j",
    (value) => expect(kathmanduInputToIso(value)).toBeNull(),
  );

  test("writes durations in words", () => {
    expect([30, 60, 90].map(formatDuration)).toEqual(["30 min", "1 h", "1 h 30 min"]);
  });
});
