import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";

export interface AuthState {
  user: User | null;
  /** False until the browser session has been read. */
  ready: boolean;
}

export const AuthContext = createContext<AuthState>({ user: null, ready: false });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
