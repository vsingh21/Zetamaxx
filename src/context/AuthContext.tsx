import { useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import {
  supabase,
  signIn as sbSignIn,
  signOut as sbSignOut,
  signUp as sbSignUp,
} from "../lib/supabase";
import { AuthContext } from "../hooks/useAuth";
import { GUEST, useDrills } from "../hooks/useDrills";
import { usePreferences } from "../hooks/usePreferences";
import type { Profile } from "../types";

// Remembers the choice to play without an account.
const GUEST_KEY = "playing-as-guest";

function readGuest(): boolean {
  try {
    return localStorage.getItem(GUEST_KEY) === "1";
  } catch {
    return false;
  }
}

function storeGuest(guest: boolean) {
  try {
    if (guest) localStorage.setItem(GUEST_KEY, "1");
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    // Storage can be blocked; it then lasts until the page is closed
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(readGuest);

  async function fetchProfile(userId: string) {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    setProfile(data ?? null);
  }

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        setGuest(false);
        storeGuest(false);
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Waits for the session, so a reload doesn't show the guest's drills first
  const owner = user?.id ?? (guest && !loading ? GUEST : null);
  useEffect(() => {
    useDrills.getState().open(owner);
    usePreferences.getState().open(owner);
  }, [owner]);

  function playAsGuest() {
    storeGuest(true);
    setGuest(true);
  }

  useEffect(() => {
    function onOnline() {
      useDrills.getState().save();
      useDrills.getState().refresh(); // does nothing if they loaded before
    }
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  async function handleSignIn(identifier: string, password: string) {
    const { error } = await sbSignIn(identifier, password);
    return { error: error as Error | null };
  }

  async function handleSignUp(
    email: string,
    password: string,
    username: string,
  ) {
    const { data, error } = await sbSignUp(email, password, username);
    return {
      error: error as Error | null,
      confirm: !error && !data?.session,
    };
  }

  async function handleSignOut() {
    await sbSignOut();
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        guest: guest && !user,
        playAsGuest,
        signIn: handleSignIn,
        signUp: handleSignUp,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
