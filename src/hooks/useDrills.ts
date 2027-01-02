import { create } from "zustand";
import { buildDrills } from "../lib/insights";
import { fetchAttempts, fetchSessions, saveDrill } from "../lib/supabase";
import type { Answer, Drill, GameSettings, PendingDrill } from "../types";

/** "scores" is when drills are here but their answers are still on the way. */
type Status = "loading" | "scores" | "ready" | "failed";

/** Stands in for a user id when playing without an account. */
export const GUEST = "guest";

interface DrillStore {
  userId: string | null;
  drills: Drill[]; // oldest first, including any still being saved
  status: Status;
  pending: PendingDrill[];
  saving: boolean;
  /** Switches to another person's drills, or to none when signed out. */
  open: (userId: string | null) => void;
  /** Reads the drills again, unless that happened recently. */
  refresh: () => Promise<void>;
  /** Keeps a drill that has just been played, and returns its id. */
  finish: (
    settings: GameSettings,
    startedAt: Date,
    answers: Answer[],
  ) => string;
  /** Saves everything that hasn't reached the database yet. */
  save: () => Promise<void>;
}

const FRESH_FOR = 5 * 60_000; // ms
let loadedAt = 0;

// ── Unsaved drills ───────────────────────────────────────────────────────────
// Kept in the browser until the database has them, so closing the tab or
// losing the connection doesn't lose a result. Without an account this is the
// only place they are kept.

const storageKey = (userId: string) => `unsaved:${userId}`;

function readPending(userId: string): PendingDrill[] {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]");
    return (stored as PendingDrill[]).map((p) => ({
      ...p,
      drill: { ...p.drill, at: new Date(p.drill.at) },
    }));
  } catch {
    return [];
  }
}

// Goes through what is stored rather than what this tab remembers, so two open
// tabs don't drop each other's drills.
function changePending(
  userId: string,
  change: (pending: PendingDrill[]) => PendingDrill[],
): boolean {
  try {
    const next = change(readPending(userId));
    if (next.length > 0)
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
    else localStorage.removeItem(storageKey(userId));
    return true;
  } catch {
    // Storage can be blocked; the drill is still kept while this tab is open.
    return false;
  }
}

/** Hands drills played without an account to the one just signed in to. */
function bringGuestDrills(userId: string) {
  const played = readPending(GUEST);
  if (played.length === 0) return;
  // Only let go of them once they are safely stored for the account
  if (changePending(userId, (pending) => [...pending, ...played]))
    changePending(GUEST, () => []);
}

/** Whether signing in would bring drills along. */
export const hasGuestDrills = () => readPending(GUEST).length > 0;

/** Forgets what is waiting to be saved for an account that is gone. */
export const forgetPending = (userId: string) =>
  changePending(userId, () => []);

// ── The store ────────────────────────────────────────────────────────────────

/** Adds drills that the database didn't return, such as one still saving. */
function merge(fetched: Drill[], local: Drill[]): Drill[] {
  const ids = new Set(fetched.map((d) => d.id));
  return [...fetched, ...local.filter((d) => !ids.has(d.id))].sort(
    (a, b) => a.at.getTime() - b.at.getTime(),
  );
}

export const useDrills = create<DrillStore>((set, get) => ({
  userId: null,
  drills: [],
  status: "loading",
  pending: [],
  saving: false,

  open(userId) {
    if (userId === get().userId) return;
    if (userId === GUEST) {
      const drills = readPending(GUEST).map((p) => p.drill);
      set({ userId, pending: [], drills: merge([], drills), status: "ready" });
      return;
    }
    if (userId) bringGuestDrills(userId);
    const pending = userId ? readPending(userId) : [];
    loadedAt = 0;
    set({
      userId,
      pending,
      drills: merge(
        [],
        pending.map((p) => p.drill),
      ),
      status: "loading",
    });
    if (!userId) return;
    get().refresh();
    get().save();
  },

  async refresh() {
    const { userId } = get();
    if (!userId || userId === GUEST) return;
    if (Date.now() - loadedAt < FRESH_FOR) return;
    loadedAt = Date.now(); // also stops a second load while this one runs
    const current = () => get().userId === userId;
    try {
      const answers = fetchAttempts(userId);
      answers.catch(() => {}); // reported below, once the scores are in
      const sessions = await fetchSessions(userId);
      if (!current()) return;
      // Scores are far smaller than answers, so show them as soon as they come
      if (get().status !== "ready")
        set({
          drills: merge(buildDrills(sessions, []), get().drills),
          status: "scores",
        });
      const fetched = buildDrills(sessions, await answers);
      if (!current()) return;
      set({ drills: merge(fetched, get().drills), status: "ready" });
    } catch (error) {
      console.error("Failed to load drills:", error);
      if (!current()) return;
      loadedAt = 0;
      if (get().status !== "ready") set({ status: "failed" });
    }
  },

  finish(settings, startedAt, answers) {
    const drill: Drill = {
      id: crypto.randomUUID(),
      at: startedAt,
      preset: settings.preset,
      settings,
      duration: settings.duration,
      score: answers.length,
      answers,
      ordered: true,
      missed: answers.filter((a) => a.missedAs !== undefined).length,
    };
    const entry = { drill, answerIds: answers.map(() => crypto.randomUUID()) };
    const { userId } = get();
    if (userId) changePending(userId, (pending) => [...pending, entry]);
    if (userId === GUEST) {
      set((s) => ({ drills: merge(s.drills, [drill]) }));
      return drill.id;
    }
    set((s) => ({
      drills: merge(s.drills, [drill]),
      pending: [...s.pending, entry],
    }));
    get().save();
    return drill.id;
  },

  async save() {
    if (get().saving) return; // that run also picks up anything new
    set({ saving: true });
    const tried = new Set<string>();
    for (;;) {
      const { userId, pending } = get();
      const next = pending.find((p) => !tried.has(p.drill.id));
      if (!userId || !next) break;
      tried.add(next.drill.id);
      try {
        await saveDrill(next, userId);
        const others = (list: PendingDrill[]) =>
          list.filter((p) => p.drill.id !== next.drill.id);
        changePending(userId, others);
        set((s) => ({ pending: others(s.pending) }));
        // The connection is back, so the past drills can be read too
        if (get().status === "failed") get().refresh();
      } catch (error) {
        console.error("Failed to save a drill:", error);
      }
    }
    set({ saving: false });
  },
}));
