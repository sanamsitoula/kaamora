import { createContext, use } from "react";

import type { Session, User } from "../api/types";

export type AuthState =
  | { status: "loading" }
  | { status: "unreachable"; message: string }
  | { status: "anonymous"; /** Someone chose to leave, so the next sign-in starts afresh. */ isDeliberate: boolean }
  | { status: "authenticated"; user: User };

export interface AuthContextValue {
  state: AuthState;
  /** Runs the request that signs in while no other tab can touch the session cookie. */
  signIn: (authenticate: () => Promise<Session>) => Promise<void>;
  signOut: () => Promise<void>;
  restore: () => Promise<void>;
  setUser: (user: User) => void;
  /** Drop the session in every tab, once the server has already ended it. */
  forgetEverywhere: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth needs an AuthProvider above it.");
  return value;
}

/** The signed-in user. Only for screens behind a route guard. */
export function useUser(): User {
  const { state } = useAuth();
  if (state.status !== "authenticated") throw new Error("This screen needs a signed-in user.");
  return state.user;
}
