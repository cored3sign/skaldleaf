import { today } from "../domain/dates";
import { habitProgress, weekSummary } from "../domain/week";
import { useMomentum } from "../state/MomentumContext";

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** This week's steps, added up. An empty week invites; it never scolds. */
export function WeekPanel() {
  const { ready, log, habit } = useMomentum();
  if (!ready) return null;
  const now = today();
  const w = weekSummary(log, now);
  const kinds = [w.words && `${w.words} words`, w.tasks && n(w.tasks, "task"), w.cards && n(w.cards, "new card"), w.sends && `${w.sends} sent out`].filter(Boolean) as string[];
  const h = habit && habitProgress(log, habit, now);
  return (
    <section className="week" aria-label="This week on the map">
      <h2>This week on the map</h2>
      {w.steps > 0 ? (
        <>
          <p className="big">{n(w.steps, "step")} this week</p>
          {kinds.length > 0 && (
            <ul>
              {kinds.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          )}
          {w.stages.length > 0 && <p>{`Stamped: ${w.stages.join(", ")}`}</p>}
          <p className="sub">{`${n(w.total, "step")} since you started`}</p>
        </>
      ) : (
        <p>{w.total ? `A new week. ${n(w.total, "step")} so far, all of them yours.` : "A new week. Every step you take will show up here."}</p>
      )}
      {h && habit && <p className="habit">{`This week: ${h.done} of ${h.goal} ${habit.unit}`}</p>}
    </section>
  );
}
