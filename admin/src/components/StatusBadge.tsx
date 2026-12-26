import type { StatusLabel, Tone } from "../lib/status";

const TONES: Record<Tone, string> = {
  waiting: "bg-marigold text-on-marigold border-marigold",
  good: "border-primary text-primary",
  active: "border-info text-info",
  bad: "border-danger text-danger",
  quiet: "border-control text-ink-muted",
};

export function StatusBadge({ label, tone }: StatusLabel) {
  return (
    <span
      className={`inline-block rounded-full border px-3 py-0.5 text-sm font-semibold ${TONES[tone]}`}
    >
      {label}
    </span>
  );
}
