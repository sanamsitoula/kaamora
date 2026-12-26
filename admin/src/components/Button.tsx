import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";

type Variant = "primary" | "secondary" | "danger" | "quiet";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-button text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:not-disabled:bg-primary/90",
  secondary: "border border-control bg-surface text-ink hover:not-disabled:border-primary",
  danger: "border border-danger bg-surface text-danger hover:not-disabled:bg-danger/10",
  quiet: "text-primary underline underline-offset-4 hover:not-disabled:decoration-2",
};

/** Small buttons keep tables dense, and grow back to full size under a finger. */
const SIZES = {
  normal: "min-h-12 px-4 py-2",
  small: "min-h-9 px-3 text-sm pointer-coarse:min-h-12",
};
type Size = keyof typeof SIZES;

const classes = (variant: Variant, size: Size, extra = "") =>
  `${BASE} ${SIZES[size]} ${VARIANTS[variant]} ${extra}`;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Shown instead of the label, and blocks a second press, while work is under way. */
  busyLabel?: string | false;
}

export function Button({
  variant = "primary",
  size = "normal",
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
      className={classes(variant, size, className)}
      disabled={disabled || Boolean(busyLabel)}
      aria-busy={Boolean(busyLabel)}
    >
      {busyLabel || children}
    </button>
  );
}

export function LinkButton({
  variant = "primary",
  size = "normal",
  className,
  ...rest
}: Omit<LinkProps, "className"> & { variant?: Variant; size?: Size; className?: string }) {
  return <Link {...rest} className={classes(variant, size, className)} />;
}
