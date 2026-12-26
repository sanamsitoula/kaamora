import {
  type ComponentPropsWithRef,
  type InputHTMLAttributes,
  type ReactNode,
  useId,
} from "react";

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
}

const CONTROL =
  "min-h-12 w-full min-w-0 rounded-ticket border border-control bg-surface px-3 py-2 text-ink disabled:opacity-70 aria-invalid:border-2 aria-invalid:border-danger";

function useFieldIds({ hint, error }: Pick<FieldProps, "hint" | "error">) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    aria: { "aria-describedby": describedBy || undefined, "aria-invalid": Boolean(error) },
  };
}

function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  children,
}: FieldProps & { id: string; required?: boolean | undefined; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
        {required === false && <span className="font-normal text-ink-muted"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Pass `required={false}` to mark a field optional; the schema does the enforcing.
 * Filters pass `aria-required={false}`: they are not questions, so "optional" means nothing.
 */
export function TextField({ label, hint, error, required, ...input }: FieldProps & ComponentPropsWithRef<"input">) {
  const { id, aria } = useFieldIds({ hint, error });
  return (
    <FieldShell {...{ id, label, hint, error, required }}>
      <input aria-required={required !== false} {...input} {...aria} id={id} className={CONTROL} />
    </FieldShell>
  );
}

export function TextAreaField({ label, hint, error, required, ...input }: FieldProps & ComponentPropsWithRef<"textarea">) {
  const { id, aria } = useFieldIds({ hint, error });
  return (
    <FieldShell {...{ id, label, hint, error, required }}>
      <textarea rows={4} aria-required={required !== false} {...input} {...aria} id={id} className={CONTROL} />
    </FieldShell>
  );
}

export interface Option {
  value: string | number;
  label: string;
}

export function SelectField({
  label,
  hint,
  error,
  required,
  options,
  placeholder,
  ...input
}: FieldProps & ComponentPropsWithRef<"select"> & { options: Option[]; placeholder?: string }) {
  const { id, aria } = useFieldIds({ hint, error });
  return (
    <FieldShell {...{ id, label, hint, error, required }}>
      <select aria-required={required !== false} {...input} {...aria} id={id} className={CONTROL}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckboxField({ label, ...input }: { label: string } & ComponentPropsWithRef<"input">) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input {...input} type="checkbox" className="size-5 shrink-0 accent-primary" />
      <span>{label}</span>
    </label>
  );
}

/** A set of checkboxes or radios with one question above it. */
export function ChoiceGroup({
  legend,
  type,
  options,
  error,
  inputProps,
}: {
  legend: string;
  type: "checkbox" | "radio";
  options: Option[];
  error?: string | undefined;
  inputProps: InputHTMLAttributes<HTMLInputElement> & ComponentPropsWithRef<"input">;
}) {
  const { id, aria } = useFieldIds({ hint: undefined, error });
  return (
    <fieldset {...aria} className="grid gap-1">
      <legend className="font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-x-6">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-12 items-center gap-2">
            <input {...inputProps} type={type} value={option.value} className="size-5 accent-primary" />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
