import type { Role, SelfServiceRole } from "../api/types";

const HOME: Record<Role, string> = {
  customer: "/customer/bookings",
  student: "/student",
  business: "/business/shifts",
  // Operations staff have their own app and cannot sign in here with a code.
  admin: "/sign-in",
};

export const PORTALS = ["customer", "student", "business"] as const satisfies readonly SelfServiceRole[];

export const homeFor = (role: Role) => HOME[role];

/** The account type an address belongs to, or null for pages that several share. */
export function portalOf(path: string): SelfServiceRole | null {
  return PORTALS.find((role) => path === `/${role}` || path.startsWith(`/${role}/`)) ?? null;
}

export function signInPathFor(path: string): string {
  const portal = portalOf(path);
  return portal ? `/${portal}/sign-in` : "/sign-in";
}

/** Set by a sign-in page when the number turned out to have another account type. */
export function wantedRole(state: unknown): SelfServiceRole | null {
  if (typeof state !== "object" || state === null || !("wanted" in state)) return null;
  return PORTALS.find((role) => role === state.wanted) ?? null;
}
