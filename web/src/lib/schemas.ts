import { z } from "zod";

import { parseNpr } from "./money";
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
