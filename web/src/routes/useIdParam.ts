import { useParams } from "react-router";

/** The `:id` in the address as a number, or null when it is not one. */
export function useIdParam(): number | null {
  const { id = "" } = useParams();
  return /^\d{1,15}$/.test(id) ? Number(id) : null;
}
