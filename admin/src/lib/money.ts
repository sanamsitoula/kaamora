const PAISA_PER_RUPEE = 100;
/** Up to 9 digits before the point stays far inside the safe integer range. */
const AMOUNT = /^(\d{1,9})(?:\.(\d{1,2}))?$/;
/** The last group has three digits, so "12,50" is refused rather than read as 1,250. */
const GROUPED = /^\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d{1,2})?$/;

/** `125050` becomes `NPR 1,250.50`; whole rupees drop the decimals. */
export function formatPaisa(paisa: number): string {
  const sign = paisa < 0 ? "-" : "";
  const amount = Math.abs(paisa);
  const rest = amount % PAISA_PER_RUPEE;
  const rupees = (amount - rest) / PAISA_PER_RUPEE;
  const decimals = rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`;
  return `${sign}NPR ${rupees.toLocaleString("en-US")}${decimals}`;
}

/**
 * Turn a typed amount with at most two decimals into hundredths, working on the
 * digits so that 19.99 can never become 1998.9999. Returns null when it is not
 * a plain amount.
 */
export function parseHundredths(input: string): number | null {
  const typed = input.trim();
  const match = AMOUNT.exec(GROUPED.test(typed) ? typed.replaceAll(",", "") : typed);
  if (!match) return null;
  const [, whole = "0", decimals = ""] = match;
  return Number.parseInt(whole + decimals.padEnd(2, "0"), 10);
}

export const parseNpr = parseHundredths;

/** The reverse, for filling an input: `125050` becomes `1250.50`. */
export function hundredthsToInput(value: number): string {
  const rest = value % PAISA_PER_RUPEE;
  const whole = String((value - rest) / PAISA_PER_RUPEE);
  return rest === 0 ? whole : `${whole}.${String(rest).padStart(2, "0")}`;
}
