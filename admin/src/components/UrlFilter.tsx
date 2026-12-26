import { useSearchParams } from "react-router";

import { type Option, SelectField } from "./fields";

/** A filter kept in the address, so a filtered list can be shared or reloaded. */
export function useUrlFilter<T extends string>(name: string, allowed: readonly T[]): T | undefined {
  const [params] = useSearchParams();
  return allowed.find((value) => value === params.get(name));
}

export function UrlFilter({
  name,
  label,
  options,
  anyLabel,
}: {
  name: string;
  label: string;
  options: Option[];
  anyLabel: string;
}) {
  const [params, setParams] = useSearchParams();
  const change = (value: string) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  };
  return (
    <div className="w-56 max-w-full">
      <SelectField
        label={label}
        aria-required={false}
        placeholder={anyLabel}
        options={options}
        value={params.get(name) ?? ""}
        onChange={(event) => change(event.target.value)}
      />
    </div>
  );
}
