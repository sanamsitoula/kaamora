/**
 * Facts only the company can supply. While one is null, pages show a visible
 * "To be completed" note instead of a made-up value. Fill them in before launch.
 */
export const COMPANY: Record<"legalName" | "address" | "email" | "phone" | "hours", string | null> = {
  legalName: null,
  address: null,
  email: null,
  phone: null,
  hours: null,
};
