import type { Role } from "../api/types";

const HOME: Record<Role, string> = {
  customer: "/customer/bookings",
  student: "/student",
  business: "/business/shifts",
  // Operations staff have their own app and cannot sign in here with a code.
  admin: "/sign-in",
};

export const homeFor = (role: Role) => HOME[role];
