import { problemText } from "../../lib/insights";
import type { Answer } from "../../types";

/** Problems whose first full answer was wrong, and what was typed. */
export default function MissedAnswers({ answers }: { answers: Answer[] }) {
  const missed = answers.filter((a) => a.missedAs !== undefined);
  if (missed.length === 0) return null;

  return (
    <section>
      <h2 className="mb-3">Not right first time</h2>
      <ul className="grid grid-cols-2 gap-x-8 gap-y-3 tabular-nums sm:grid-cols-3 min-[901px]:grid-cols-5">
        {missed.map((a, i) => (
          <li key={i}>
            <b className="font-semibold">
              {problemText(a)} = {a.answer}
            </b>
            <span className="block text-sm text-muted">
              You typed {a.missedAs}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
