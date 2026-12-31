import { useEffect, useState } from "react";
import Navbar from "../components/common/Navbar";
import SplitStrip from "../components/charts/SplitStrip";
import SettingsForm from "../components/settings/SettingsForm";
import { useAuth } from "../context/AuthContext";
import { formatWhen } from "../lib/format";
import { buildDrills, currentStreak, timeline } from "../lib/insights";
import { fetchAttempts, fetchSessions } from "../lib/supabase";
import type { Drill } from "../types";

export default function HomePage() {
  const userId = useAuth().user?.id;
  const [drills, setDrills] = useState<Drill[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    async function load(id: string) {
      const sessions = await fetchSessions(id);
      // Only the latest drill is drawn answer by answer.
      const latest = sessions.slice(-1).map((s) => s.id);
      const attempts = await fetchAttempts(id, latest);
      if (current) setDrills(buildDrills(sessions, attempts));
    }
    load(userId).catch((error) => {
      console.error("Failed to load past drills:", error);
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [userId]);

  return (
    <>
      <Navbar />
      <main className="page !gap-[26px]">
        <h1>Pick a drill</h1>
        <SettingsForm drills={drills} />
        {failed && (
          <p role="alert" className="error-note">
            Your past scores couldn't be loaded. You can still start a drill.
          </p>
        )}
        {drills && drills.length > 0 && <LastDrill drills={drills} />}
      </main>
    </>
  );
}

function LastDrill({ drills }: { drills: Drill[] }) {
  const [now] = useState(() => new Date());
  const last = drills[drills.length - 1];
  // Drills saved before answer order was recorded can't be drawn in sequence.
  if (last.answers.length === 0 || !last.ordered) return null;
  const streak = currentStreak(drills, now);

  return (
    <section>
      <div className="heading-row">
        <h2>Your last drill, answer by answer</h2>
        <p className="text-muted">
          {last.score} correct {formatWhen(last.at, now)}. Taller bars took
          longer.
          {streak > 1 && ` ${streak} days in a row.`}
        </p>
      </div>
      <SplitStrip
        answers={timeline(last.answers)}
        duration={last.duration}
        height={120}
        slowest={3}
      />
    </section>
  );
}
