import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";

type Variant = "primary" | "secondary" | "danger" | "quiet" | "ink" | "outline";

const BASE =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-button px-4 py-2 text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:not-disabled:bg-primary/90",
  secondary: "border border-control bg-surface text-ink hover:not-disabled:border-primary",
  danger: "border border-danger bg-surface text-danger hover:not-disabled:bg-danger/10",
  /** The main action on a marigold band. The same in light and dark. */
  ink: "bg-on-marigold text-white hover:not-disabled:bg-on-marigold/85",
  /** Any other action on a coloured band: takes the colour of the text around it. */
  outline: "border border-current hover:not-disabled:bg-current/10",
  quiet: "text-primary underline underline-offset-4 hover:not-disabled:decoration-2",
};

const classes = (variant: Variant, extra = "") => `${BASE} ${VARIANTS[variant]} ${extra}`;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Shown instead of the label, and blocks a second press, while work is under way. */
  busyLabel?: string | false;
}

export function Button({
  variant = "primary",
  busyLabel = false,
  type = "button",
  className,
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={classes(variant, className)}
      disabled={disabled || Boolean(busyLabel)}
      aria-busy={Boolean(busyLabel)}
    >
      {busyLabel || children}
    </button>
  );
}

export function LinkButton({
  variant = "primary",
  className,
  ...rest
}: Omit<LinkProps, "className"> & { variant?: Variant; className?: string }) {
  return <Link {...rest} className={classes(variant, className)} />;
}
