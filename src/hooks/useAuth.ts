import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";
import type { Profile } from "../types";

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  /** Playing without an account, with everything kept in the browser. */
  guest: boolean;
  playAsGuest: () => void;
  signIn: (
    identifier: string,
    password: string,
  ) => Promise<{ error: Error | null }>;
  signUp: (
    email: string,
    password: string,
    username: string,
  ) => Promise<{ error: Error | null; confirm: boolean }>; // by email first
  signOut: () => Promise<void>;
}

/** Filled in by AuthProvider. */
export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
