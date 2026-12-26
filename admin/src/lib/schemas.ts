import { z } from "zod";

import { parseHundredths, parseNpr } from "./money";
import { kathmanduInputToIso } from "./time";

/** A `datetime-local` value typed in Nepal time, sent to the API as UTC. */
export const nepalDateTime = z.string().transform((value, context) => {
  const iso = kathmanduInputToIso(value);
  if (iso === null) {
    context.addIssue({ code: "custom", message: "Choose a date and time." });
    return z.NEVER;
  }
  return iso;
});

/** An amount typed in rupees, sent to the API as integer paisa. */
export const nprAmount = z.string().transform((value, context) => {
  const paisa = parseNpr(value);
  if (paisa === null || paisa === 0) {
    context.addIssue({ code: "custom", message: "Enter an amount in rupees, such as 250 or 250.50." });
    return z.NEVER;
  }
  return paisa;
});

export const requiredText = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, `Use at most ${max} characters.`);

export const requiredChoice = (message: string) => z.string().min(1, message).transform(Number);

const MAX_COMMISSION_BPS = 5_000;

/** A percentage with up to two decimals, sent to the API as basis points: 15 is 1500. */
export const commissionPercent = z.string().transform((value, context) => {
  const bps = parseHundredths(value);
  if (bps === null || bps > MAX_COMMISSION_BPS) {
    context.addIssue({ code: "custom", message: "Enter a percentage from 0 to 50, such as 15 or 12.5." });
    return z.NEVER;
  }
  return bps;
});

/** Like `nprAmount`, for figures that may be zero. */
export const nprAmountOrZero = z.string().transform((value, context) => {
  const paisa = parseNpr(value);
  if (paisa === null) {
    context.addIssue({ code: "custom", message: "Enter an amount in rupees, such as 0 or 250.50." });
    return z.NEVER;
  }
  return paisa;
});
