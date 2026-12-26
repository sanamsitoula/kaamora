/** The work ticket, as in favicon.svg: a stub, a perforation and a job that is done. */
export function BrandMark({ isOnMarigold = false }: { isOnMarigold?: boolean }) {
  return (
    <svg viewBox="2 6 28 20" className="h-6 w-8 shrink-0" aria-hidden="true" focusable="false">
      <rect x="2" y="6" width="28" height="20" rx="5" fill="#0f6b4f" />
      <path d="M7 6h5v20H7a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z" className={isOnMarigold ? "fill-white" : "fill-marigold"} />
      <path d="M12 8v16" stroke={isOnMarigold ? "#0f6b4f" : "#fff"} strokeWidth="1.5" strokeDasharray="2 2" />
      <path
        d="M17 16.5l3 3 6-7"
        fill="none"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
