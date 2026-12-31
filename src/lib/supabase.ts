import { createClient, FunctionsHttpError } from "@supabase/supabase-js";
import type { DbProblemAttempt, GameResult, GameSession } from "../types";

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

export async function signOut() {
  return supabase.auth.signOut();
}

// ─── Game persistence ─────────────────────────────────────────────────────────

function answerTimes(result: GameResult): string[] {
  let ms = new Date(result.startedAt).getTime();
  return result.attempts.map((a) => {
    ms += a.timeTakenMs;
    return new Date(ms).toISOString();
  });
}

export async function saveGameResult(result: GameResult, userId: string) {
  // 1. Insert session
  const { data: session, error: sessionError } = await supabase
    .from("game_sessions")
    .insert({
      user_id: userId,
      started_at: result.startedAt,
      duration_seconds: result.durationSeconds,
      settings: result.settings,
      total_correct: result.totalCorrect,
      total_attempted: result.totalAttempted,
    })
    .select("id")
    .single();

  if (sessionError || !session) {
    console.error("Failed to save session:", sessionError);
    return { error: sessionError };
  }

  // 2. Bulk insert problem attempts, each stamped with when it was answered.
  // Left to the database, every row in the insert would share one timestamp
  // and the order of the drill would be lost.
  const answeredAt = answerTimes(result);
  const attempts: DbProblemAttempt[] = result.attempts.map((a, i) => ({
    created_at: answeredAt[i],
    session_id: session.id,
    user_id: userId,
    operation: a.operation,
    operand1: a.operand1,
    operand2: a.operand2,
    correct_answer: a.correctAnswer,
    user_answer: a.userAnswer,
    is_correct: a.isCorrect,
    time_taken_ms: a.timeTakenMs,
  }));

  if (attempts.length > 0) {
    const { error: attemptsError } = await supabase
      .from("problem_attempts")
      .insert(attempts);

    if (attemptsError) {
      console.error("Failed to save attempts:", attemptsError);
    }
  }

  return { sessionId: session.id, error: null };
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

/** Answers in the order they were given, for some drills or for all of them. */
export async function fetchAttempts(
  userId: string,
  sessionIds?: string[],
): Promise<DbProblemAttempt[]> {
  if (sessionIds?.length === 0) return [];
  return fetchPages<DbProblemAttempt>((from, to) => {
    let query = supabase
      .from("problem_attempts")
      .select("*")
      .eq("user_id", userId);
    if (sessionIds) query = query.in("session_id", sessionIds);
    return query.order("created_at").order("id").range(from, to);
  });
}
