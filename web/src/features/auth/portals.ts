import type { SelfServiceRole } from "../../api/types";

interface Portal {
  signIn: string;
  who: string;
  line: string;
  points: string[];
}

export const PORTAL_TEXT: Record<SelfServiceRole, Portal> = {
  customer: {
    signIn: "Customer sign-in",
    who: "I need help at home",
    line: "Book tutoring, cleaning, moving or tech help.",
    points: [
      "See the full price before you book.",
      "Follow each booking from request to finish.",
      "Report a problem from the booking itself.",
    ],
  },
  student: {
    signIn: "Student sign-in",
    who: "I am a student looking for work",
    line: "Accept gigs and shifts that fit around your classes.",
    points: [
      "See the pay before you accept.",
      "Set the hours you are free each week.",
      "Check in, check out and follow your payouts.",
    ],
  },
  business: {
    signIn: "Business sign-in",
    who: "I hire for a business",
    line: "Post shifts and choose from verified students.",
    points: [
      "Set the hours, the places and the hourly pay.",
      "Confirm the applicants you want.",
      "Close the shift to see the wages and our commission.",
    ],
  },
};
