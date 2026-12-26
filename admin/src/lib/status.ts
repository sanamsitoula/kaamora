import type {
  ApplicationStatus,
  BookingStatus,
  DisputeStatus,
  DocType,
  Payment,
  PaymentMethod,
  PayoutStatus,
  Role,
  ShiftStatus,
  VerificationStatus,
} from "../api/types";

export type Tone = "waiting" | "good" | "active" | "bad" | "quiet";

export interface StatusLabel {
  label: string;
  tone: Tone;
}

export const BOOKING_STATUS: Record<BookingStatus, StatusLabel> = {
  requested: { label: "Finding a student", tone: "waiting" },
  assigned: { label: "Waiting for student", tone: "waiting" },
  accepted: { label: "Confirmed", tone: "good" },
  in_progress: { label: "In progress", tone: "active" },
  completed: { label: "Completed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const SHIFT_STATUS: Record<ShiftStatus, StatusLabel> = {
  open: { label: "Open", tone: "good" },
  closed: { label: "Closed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const APPLICATION_STATUS: Record<ApplicationStatus, StatusLabel> = {
  applied: { label: "Applied", tone: "waiting" },
  approved: { label: "Confirmed", tone: "good" },
  rejected: { label: "Not selected", tone: "bad" },
  withdrawn: { label: "Withdrawn", tone: "quiet" },
  no_show: { label: "No-show", tone: "bad" },
  completed: { label: "Completed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const VERIFICATION_STATUS: Record<VerificationStatus, StatusLabel> = {
  pending: { label: "Waiting for review", tone: "waiting" },
  approved: { label: "Approved", tone: "good" },
  rejected: { label: "Rejected", tone: "bad" },
  unsubmitted: { label: "Not sent yet", tone: "quiet" },
};

export const PAYOUT_STATUS: Record<PayoutStatus, StatusLabel> = {
  pending: { label: "To pay", tone: "waiting" },
  paid: { label: "Paid", tone: "good" },
  void: { label: "Void", tone: "quiet" },
};

export const DISPUTE_STATUS: Record<DisputeStatus, StatusLabel> = {
  open: { label: "Open", tone: "waiting" },
  resolved: { label: "Resolved", tone: "good" },
};

export const PAYMENT_KIND: Record<Payment["kind"], StatusLabel> = {
  payment: { label: "Received", tone: "good" },
  refund: { label: "Refund", tone: "active" },
  reversal: { label: "Reversal", tone: "bad" },
};

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank: "Bank transfer",
  esewa: "eSewa",
  khalti: "Khalti",
};

export const ROLES: Record<Role, string> = {
  customer: "Customer",
  student: "Student",
  business: "Business",
  admin: "Operations",
};

export const DOC_TYPES: Record<DocType, string> = {
  citizenship: "Citizenship certificate",
  student_id: "Student ID card",
  photo: "Photo",
  business_registration: "Business registration",
  pan: "PAN certificate",
};

/** Dropdown choices for a table of labels. */
export const optionsFor = (labels: Record<string, StatusLabel | string>) =>
  Object.entries(labels).map(([value, label]) => ({
    value,
    label: typeof label === "string" ? label : label.label,
  }));
