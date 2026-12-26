import { useAuth } from "../../auth/context";

/** Only customers can book; other accounts would be sent away from the form. */
export function useCanBook(): boolean {
  const { state } = useAuth();
  return state.status !== "authenticated" || state.user.role === "customer";
}
