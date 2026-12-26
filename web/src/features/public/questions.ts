export type Audience = "customer" | "student" | "business";

export interface Question {
  about: Audience | "account";
  question: string;
  answer: string;
}

/** Every answer describes what the service enforces today. Change both together. */
export const QUESTIONS: Question[] = [
  {
    about: "customer",
    question: "How is the price worked out?",
    answer: "Each service has an hourly rate. You choose the length and see the full price before you book. That price is fixed with your booking, even if the rate changes later.",
  },
  {
    about: "customer",
    question: "Can I choose the student?",
    answer: "No. Our team offers your booking to a verified student who is free at that time. You see the student’s name once one is chosen.",
  },
  {
    about: "customer",
    question: "Can I cancel a booking?",
    answer: "Yes, before the start time, from the booking’s page. A cancelled booking costs nothing. Once a confirmed booking has reached its start time, report a problem instead and our team will look into it.",
  },
  {
    about: "customer",
    question: "How do I pay?",
    answer: "By cash, bank transfer, eSewa or Khalti. You do not pay on this website. Our team records what you paid, and your booking shows the amount due and what we have received so far.",
  },
  {
    about: "customer",
    question: "What if nobody comes, or the work goes wrong?",
    answer: "Open the booking and report a problem. Our team looks into it and can change what you pay and what the student receives.",
  },
  {
    about: "student",
    question: "What do I need to start?",
    answer: "Your date of birth, your college, a photo of your citizenship certificate and a photo of your student ID card. Our team checks them before you can take work.",
  },
  {
    about: "student",
    question: "Do I have to be 18?",
    answer: "For work in someone’s home, yes. We do not set an age limit for other work at the moment.",
  },
  {
    about: "student",
    question: "When am I paid?",
    answer: "After the work is finished and the customer or business has paid in full. Our team then pays you and records the method and reference under Earnings.",
  },
  {
    about: "student",
    question: "Can I turn down a gig?",
    answer: "Yes. A gig is only an offer until you accept it. You see the time, the area and your pay first.",
  },
  {
    about: "business",
    question: "Who can post shifts?",
    answer: "A business we have verified. Send your business name, registration number and a photo of your registration certificate.",
  },
  {
    about: "business",
    question: "What does a shift cost?",
    answer: "You set the hourly pay, at or above the minimum we allow. After the shift you pay the students’ wages plus our commission. Both amounts are on the shift’s page.",
  },
  {
    about: "business",
    question: "Can I cancel a shift?",
    answer: "Yes, until it starts or a student checks in. Students who applied are told.",
  },
  {
    about: "account",
    question: "Why is there no password?",
    answer: "You sign in with a 6-digit code sent to your phone. Each code works once and for a few minutes. Never give a code to anyone, including our team.",
  },
  {
    about: "account",
    question: "Can one number have two account types?",
    answer: "No. Each phone number has one account, and its type cannot be changed. Use another number for another type.",
  },
  {
    about: "account",
    question: "Is there a phone app?",
    answer: "Android and iPhone apps are being prepared. Until then, this website works on your phone.",
  },
];
