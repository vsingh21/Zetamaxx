import { useState } from "react";
import { Link } from "react-router-dom";
import DailyGoal from "../components/common/DailyGoal";
import Navbar from "../components/common/Navbar";
import UnsavedNote from "../components/common/UnsavedNote";
import SplitStrip from "../components/charts/SplitStrip";
import SettingsForm from "../components/settings/SettingsForm";
import { useDrills } from "../hooks/useDrills";
import { formatWhen } from "../lib/format";
import { timeline } from "../lib/insights";
import type { Drill } from "../types";

export default function HomePage() {
  const { drills, status } = useDrills();
  const [now] = useState(() => new Date());
  const loaded = status === "scores" || status === "ready";

  return (
    <>
      <Navbar />
      <main className="page !gap-[26px]">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <h1>Pick a drill</h1>
          {loaded && <DailyGoal drills={drills} now={now} />}
        </div>
        <UnsavedNote />
        <SettingsForm drills={loaded ? drills : null} />
        {status === "failed" && (
          <p role="alert" className="error-note">
            Your past drills couldn't be loaded. You can still start one.
          </p>
        )}
        {drills.length > 0 && (
          <LastDrill drill={drills[drills.length - 1]} now={now} />
        )}
      </main>
    </>
  );
}

function LastDrill({ drill, now }: { drill: Drill; now: Date }) {
  // Drills saved before answer order was recorded can't be drawn in sequence.
  if (drill.answers.length === 0 || !drill.ordered) return null;

  return (
    <section>
      <div className="heading-row">
        <h2>Your last drill, answer by answer</h2>
        <p className="text-muted">
          {drill.score} correct {formatWhen(drill.at, now)}. Taller bars took
          longer.{" "}
          <Link to={`/drill/${drill.id}`} className="btn-link btn-link-strong">
            See the full result
          </Link>
        </p>
      </div>
      <SplitStrip
        answers={timeline(drill.answers)}
        duration={drill.duration}
        height={120}
        slowest={3}
      />
    </section>
  );
}
