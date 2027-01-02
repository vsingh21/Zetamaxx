import { createClient, FunctionsHttpError } from "@supabase/supabase-js";
import type { DbProblemAttempt, GameSession, PendingDrill } from "../types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseKey = import.meta.env
  .VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY as string;

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "[Zetamaxx] Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY.\n" +
      "Check your .env file has both values from your Supabase project dashboard.",
  );
}

export const supabase = createClient(supabaseUrl, supabaseKey);

// ─── Auth helpers ─────────────────────────────────────────────────────────────

export async function signUp(
  email: string,
  password: string,
  username: string,
) {
  const trimmedUsername = username.trim();

  // Check username uniqueness before creating auth user
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", trimmedUsername)
    .maybeSingle();

  if (existing) {
    return { data: null, error: new Error("Username already taken") };
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { username: trimmedUsername } },
  });

  if (error || !data.user) return { data, error };

  // Create profile — use upsert in case trigger already ran
  await supabase.from("profiles").upsert({
    id: data.user.id,
    username: trimmedUsername,
  });

  return { data, error };
}

// Usernames can't contain "@", so its presence means an email was entered.
export async function signIn(identifier: string, password: string) {
  const trimmed = identifier.trim();
  if (trimmed.includes("@")) {
    return supabase.auth.signInWithPassword({
      email: trimmed.toLowerCase(),
      password,
    });
  }
  return signInWithUsername(trimmed, password);
}

// Goes through an Edge Function so the matching email never reaches the browser.
async function signInWithUsername(username: string, password: string) {
  const { data, error } = await supabase.functions.invoke("username-login", {
    body: { username, password },
  });

  if (error) {
    const reply =
      error instanceof FunctionsHttpError
        ? await error.context.json().catch(() => null)
        : null;
    return {
      data: null,
      error: new Error(
        reply?.error ??
          "Username sign-in is unavailable right now. Try your email instead.",
      ),
    };
  }

  return supabase.auth.setSession(data);
}

/**
 * Removes the account with everything in it, by way of a database function
 * that can only ever delete whoever calls it.
 */
export async function deleteAccount() {
  const { error } = await supabase.rpc("delete_account");
  if (error) throw error;
}

export async function signOut() {
  return supabase.auth.signOut();
}

// ─── Game persistence ─────────────────────────────────────────────────────────

/**
 * Stores a finished drill. Safe to repeat after a failure: rows keep the same
 * ids, and any that already arrived are skipped.
 */
export async function saveDrill(
  { drill, answerIds }: PendingDrill,
  userId: string,
): Promise<void> {
  const skip = { onConflict: "id", ignoreDuplicates: true };

  const { error: sessionError } = await supabase.from("game_sessions").upsert(
    {
      id: drill.id,
      user_id: userId,
      started_at: drill.at.toISOString(),
      duration_seconds: drill.duration,
      // The only free-form column, so the count of misses goes here too
      settings: { ...drill.settings, missed: drill.missed },
      total_correct: drill.score,
      total_attempted: drill.score,
    },
    skip,
  );
  if (sessionError) throw sessionError;
  if (drill.answers.length === 0) return;

  // Each answer is stamped with when it was given. Left to the database, every
  // row in the insert would share one timestamp and their order would be lost.
  let ms = drill.at.getTime();
  const rows: DbProblemAttempt[] = drill.answers.map((a, i) => {
    const taken = Math.round(a.sec * 1000);
    ms += taken;
    return {
      id: answerIds[i],
      created_at: new Date(ms).toISOString(),
      session_id: drill.id,
      user_id: userId,
      operation: a.operation,
      operand1: a.operand1,
      operand2: a.operand2,
      correct_answer: a.answer,
      user_answer: a.missedAs ?? a.answer,
      is_correct: a.missedAs === undefined,
      time_taken_ms: taken,
    };
  });
  const { error } = await supabase.from("problem_attempts").upsert(rows, skip);
  if (error) throw error;
}

// ─── Preferences ──────────────────────────────────────────────────────────────

/** Metadata on the account, which the website and the iOS app both read. */
export async function fetchMetadata(): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user.user_metadata;
}

/** Changes only the keys given. */
export async function updateMetadata(data: Record<string, unknown>) {
  const { error } = await supabase.auth.updateUser({ data });
  if (error) throw error;
}

// ─── Insights queries ─────────────────────────────────────────────────────────

const PAGE_SIZE = 1000;

// Supabase returns at most 1,000 rows per request, without saying it left any
// out, so longer histories have to be read a page at a time.
async function fetchPages<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: Error | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(
      rows.length,
      rows.length + PAGE_SIZE - 1,
    );
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

/** Every drill, oldest first. */
export function fetchSessions(userId: string): Promise<GameSession[]> {
  return fetchPages<GameSession>((from, to) =>
    supabase
      .from("game_sessions")
      .select("*")
      .eq("user_id", userId)
      .order("started_at")
      .order("id")
      .range(from, to),
  );
}

/** Every answer, in the order they were given. */
export function fetchAttempts(userId: string): Promise<DbProblemAttempt[]> {
  return fetchPages<DbProblemAttempt>((from, to) =>
    supabase
      .from("problem_attempts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at")
      .order("id")
      .range(from, to),
  );
}
