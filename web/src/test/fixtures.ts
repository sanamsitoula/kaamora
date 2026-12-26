import type {
  Applicant,
  Application,
  Booking,
  BusinessShift,
  Job,
  Role,
  Service,
  User,
} from "../api/types";

const HOUR_MS = 3_600_000;
export const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString();

export const makeUser = (role: Role): User => ({
  id: 7,
  phone: "+9779800000002",
  full_name: "Asha Shrestha",
  role,
  is_staff: role === "admin",
  created_at: "2026-01-01T00:00:00Z",
});

export const ZONES = [
  { id: 1, name: "Baneshwor", is_active: true },
  { id: 2, name: "Thamel", is_active: true },
];
export const CATEGORIES = [
  { id: 4, name: "Tutoring", is_active: true },
  { id: 5, name: "Events", is_active: true },
];

export const SERVICE: Service = {
  id: 3,
  category: 4,
  category_name: "Tutoring",
  name: "Home tutoring",
  description: "",
  hourly_rate_paisa: 40_000,
  min_duration_minutes: 60,
  is_home_visit: true,
  is_active: true,
};

export const makeBooking = (changes: Partial<Booking> = {}): Booking => ({
  id: 11,
  status: "requested",
  service: 3,
  service_name: "Home tutoring",
  zone: 1,
  zone_name: "Baneshwor",
  address: "Shantinagar",
  notes: "Grade 8 maths",
  starts_at: fromNow(24),
  ends_at: fromNow(26),
  duration_minutes: 120,
  is_home_visit: true,
  customer: { id: 7, full_name: "Asha Shrestha", phone: null },
  student: null,
  price_paisa: 80_000,
  payout_paisa: null,
  due_paisa: 80_000,
  paid_paisa: 0,
  has_reviewed: false,
  events: [
    { from_status: "", to_status: "requested", note: "", created_at: "2026-01-03T04:15:00Z" },
  ],
  created_at: "2026-01-03T04:15:00Z",
  ...changes,
});

export const makeShift = (changes: Partial<BusinessShift> = {}): BusinessShift => ({
  id: 21,
  job: 31,
  job_title: "Registration desk",
  description: "Hand out badges.",
  business_name: "Himal Events",
  zone_name: "Thamel",
  address: "Thamel, Kathmandu",
  is_home_visit: false,
  starts_at: fromNow(48),
  ends_at: fromNow(54),
  headcount: 3,
  approved_count: 1,
  hourly_pay_paisa: 20_000,
  status: "open",
  wages_paisa: null,
  commission_paisa: null,
  total_due_paisa: null,
  paid_paisa: 0,
  closed_at: null,
  ...changes,
});

export const makeApplication = (changes: Partial<Application> = {}): Application => ({
  id: 41,
  status: "applied",
  shift: makeShift(),
  checked_in_at: null,
  checked_out_at: null,
  paid_minutes: null,
  created_at: "2026-01-03T04:15:00Z",
  ...changes,
});

export const makeApplicant = (changes: Partial<Applicant> = {}): Applicant => ({
  id: 41,
  status: "applied",
  student_id: 9,
  full_name: "Bibek Rai",
  college: "Tribhuvan University",
  phone: null,
  checked_in_at: null,
  checked_out_at: null,
  paid_minutes: null,
  created_at: "2026-01-03T04:15:00Z",
  ...changes,
});

export const JOB: Job = {
  id: 31,
  title: "Registration desk",
  description: "Hand out badges.",
  category: 5,
  category_name: "Events",
  zone: 2,
  zone_name: "Thamel",
  address: "Thamel, Kathmandu",
  hourly_pay_paisa: 20_000,
  is_home_visit: false,
  status: "open",
  created_at: "2026-01-03T04:15:00Z",
};
