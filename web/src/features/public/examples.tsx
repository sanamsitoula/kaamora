const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

type Slot = "class" | "free" | "gig" | "shift";

/** Morning classes are common in Nepal, which leaves the afternoons. */
const WEEK: readonly (readonly [part: string, short: string, slots: readonly Slot[]])[] = [
  ["Morning", "AM", ["class", "class", "class", "class", "class", "class", "free"]],
  ["Afternoon", "PM", ["free", "free", "gig", "free", "free", "free", "shift"]],
  ["Evening", "Eve", ["class", "free", "class", "gig", "class", "free", "class"]],
];

const SLOTS: Record<Slot, { text: string; className: string }> = {
  class: { text: "Busy", className: "text-ink-muted" },
  free: { text: "Free", className: "border-2 border-dashed border-primary font-semibold" },
  gig: { text: "Gig", className: "bg-marigold font-bold text-on-marigold" },
  shift: { text: "Shift", className: "bg-primary font-bold text-on-primary" },
};

/** One student's week: the hours they offer, and work they accepted. */
export function WeekExample() {
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-xs sm:border-spacing-2 sm:text-lg">
      <caption className="mt-3 caption-bottom text-left text-sm text-ink-muted">
        An example week. Our team looks at your free hours when it offers home jobs. You can turn down an offer before you accept it.
      </caption>
      <thead>
        <tr>
          <th scope="col" className="w-7 md:w-32">
            <span className="sr-only">Part of the day</span>
          </th>
          {DAYS.map((day) => (
            <th key={day} scope="col" className="pb-1 font-semibold">
              {day}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {WEEK.map(([part, short, slots]) => (
          <tr key={part}>
            <th scope="row" className="text-left text-xs font-semibold md:text-lg">
              <span aria-hidden="true" className="md:hidden">
                {short}
              </span>
              <span className="sr-only md:not-sr-only">{part}</span>
            </th>
            {slots.map((slot, index) => (
              <td key={DAYS[index]} className={`h-16 rounded-button sm:h-24 ${SLOTS[slot].className}`}>
                {SLOTS[slot].text}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const ATTENDANCE = [
  ["First student", "09:52", "14:00", "4 h"],
  ["Second student", "10:12", "14:00", "3 h 48 min"],
  ["Third student", "Did not come", "", "Nothing"],
] as const;

/** How a closed shift reads for the business that posted it. */
export function AttendanceExample() {
  return (
    <div className="torn rounded-t-ticket bg-surface px-4 pt-6 pb-10 text-ink sm:px-8 sm:pt-8">
      <p className="text-2xl font-bold sm:text-3xl">Shift, 10:00 to 14:00</p>
      <table className="mt-4 w-full text-left tabular-nums sm:text-lg">
        <caption className="mt-4 caption-bottom text-left text-sm text-ink-muted">
          An example. Coming early does not add pay, and coming late takes minutes off.
        </caption>
        <thead>
          <tr className="border-b-2 border-dashed border-control align-bottom">
            <th scope="col" className="py-2 font-semibold">Student</th>
            <th scope="col" className="py-2 font-semibold">In</th>
            <th scope="col" className="py-2 font-semibold">Out</th>
            <th scope="col" className="py-2 text-right font-semibold">Time paid</th>
          </tr>
        </thead>
        <tbody>
          {ATTENDANCE.map(([student, checkedIn, checkedOut, paid]) => (
            <tr key={student} className="border-b border-dashed border-control">
              <th scope="row" className="py-4 pr-2 font-semibold">{student}</th>
              <td className="py-4 pr-2" colSpan={checkedOut ? 1 : 2}>{checkedIn}</td>
              {checkedOut && <td className="py-4 pr-2">{checkedOut}</td>}
              <td className="py-4 text-right font-bold">{paid}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
