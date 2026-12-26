import { describe, expect, test } from "vitest";

import { formatPaisa, hundredthsToInput, parseNpr } from "./money";

describe("money", () => {
  test.each([
    [125_000, "NPR 1,250"],
    [125_050, "NPR 1,250.50"],
    [5, "NPR 0.05"],
    [0, "NPR 0"],
    [-125_050, "NPR -1,250.50".replace("NPR -", "-NPR ")],
  ])("shows %i paisa as %s", (paisa, expected) => expect(formatPaisa(paisa)).toBe(expected));

  test.each([
    ["1250", 125_000],
    ["1250.5", 125_050],
    ["1,250.50", 125_050],
    ["1,25,000", 12_500_000],
    [" 0.07 ", 7],
    // Each of these is off by a fraction when multiplied by 100 as a float.
    ["19.99", 1_999],
    ["1.15", 115],
    ["4.35", 435],
    ["1234567.89", 123_456_789],
    ["999999999.99", 99_999_999_999],
  ])("reads %j as %i paisa", (typed, paisa) => expect(parseNpr(typed)).toBe(paisa));

  test.each(["", "abc", "-5", "1.234", "1.", ".5", "1e3", "12,50", "1 000", "NaN", "9999999999"])(
    "rejects %j",
    (typed) => expect(parseNpr(typed)).toBeNull(),
  );

  test("every amount up to NPR 100 survives a round trip through the input", () => {
    for (let paisa = 0; paisa <= 10_000; paisa += 1) {
      expect(parseNpr(hundredthsToInput(paisa))).toBe(paisa);
    }
  });
});
