import type {
  ApplicationStatus,
  BookingStatus,
  DocType,
  Job,
  Payout,
  ShiftStatus,
  VerificationStatus,
} from "../api/types";

export type Tone = "waiting" | "good" | "active" | "bad" | "quiet";

export interface StatusLabel {
  label: string;
  tone: Tone;
}

const BOOKING: Record<BookingStatus, StatusLabel> = {
  requested: { label: "Finding a student", tone: "waiting" },
  assigned: { label: "Waiting for student", tone: "waiting" },
  accepted: { label: "Confirmed", tone: "good" },
  in_progress: { label: "In progress", tone: "active" },
  completed: { label: "Completed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export function bookingStatus(status: BookingStatus, isStudent = false): StatusLabel {
  if (isStudent && status === "assigned") return { label: "Offered to you", tone: "waiting" };
  return BOOKING[status];
}

export const SHIFT_STATUS: Record<ShiftStatus, StatusLabel> = {
  open: { label: "Open", tone: "good" },
  closed: { label: "Closed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const APPLICATION_STATUS: Record<ApplicationStatus, StatusLabel> = {
  applied: { label: "Waiting for a decision", tone: "waiting" },
  approved: { label: "Confirmed", tone: "good" },
  rejected: { label: "Not selected", tone: "bad" },
  withdrawn: { label: "Withdrawn", tone: "quiet" },
  no_show: { label: "No-show", tone: "bad" },
  completed: { label: "Completed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const VERIFICATION_STATUS: Record<VerificationStatus, StatusLabel> = {
  unsubmitted: { label: "Not sent yet", tone: "quiet" },
  pending: { label: "In review", tone: "waiting" },
  approved: { label: "Verified", tone: "good" },
  rejected: { label: "Needs changes", tone: "bad" },
};

export const PAYOUT_STATUS: Record<Payout["status"], StatusLabel> = {
  pending: { label: "On its way", tone: "waiting" },
  paid: { label: "Paid", tone: "good" },
  void: { label: "Nothing to pay", tone: "quiet" },
};

export const DOC_TYPES: Record<DocType, string> = {
  citizenship: "Citizenship certificate",
  student_id: "Student ID card",
  photo: "Photo of you",
  business_registration: "Business registration",
  pan: "PAN certificate",
};

export const PAYMENT_METHODS = {
  cash: "Cash",
  bank: "Bank transfer",
  esewa: "eSewa",
  khalti: "Khalti",
} as const;

export const JOB_STATUS: Record<Job["status"], StatusLabel> = {
  open: { label: "Open", tone: "good" },
  closed: { label: "Closed", tone: "quiet" },
};
