import { useState } from "react";
import { GUIDES, nextTask } from "../../domain/guides";
import { taskWins } from "../../domain/wins";
import { useMomentum } from "../../state/MomentumContext";
import type { Story, TaskState } from "../../domain/types";
import { useVault } from "../../state/VaultContext";
import { setTask } from "../../storage/project";
import { detail } from "./EditBlock";

type Status = TaskState | "open";
const LABELS: [Status, string][] = [
  ["open", "Not started"],
  ["doing", "In progress"],
  ["done", "Done"],
];

export function Pipeline({ story, onSurvey, busy }: { story: Story; onSurvey: () => Promise<void>; busy: boolean }) {
  const { fs, refresh } = useVault();
  const { record, suggested } = useMomentum();
  const looksDone = suggested[story.key] ?? [];
  const stages = GUIDES[story.format].stages;
  const [open, setOpen] = useState<number>(Math.min(story.stage, 8) - 1);
  const [error, setError] = useState("");
  const next = nextTask(story.format, story.tasks);

  const set = async (id: string, status: Status) => {
    if (!fs) return;
    try {
      const next = await setTask(fs, story, id, status);
      setError("");
      await refresh();
      await record(taskWins(story, id, next).map((w) => ({ ...w, story: story.title, key: story.key })));
    } catch (e) {
      setError(`Skaldleaf couldn't save that task. ${detail(e)}`);
    }
  };

  const show = (stage: number, id: string) => {
    setOpen(stage);
    requestAnimationFrame(() => document.getElementById(`task-${id}`)?.scrollIntoView?.({ block: "center" }));
  };

  return (
    <div className="panel">
      <h2>Pipeline checklist</h2>
      <p className="sub">Eight stages from idea to sending it out. Each task says why it matters, how to do it, and how you'll know it's done.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {next ? (
        <div className="nextup">
          <p>
            <b>Next up:</b> {next.task.title} <span className="sub-inline">{`· Stage ${next.stage + 1}, ${stages[next.stage].name}`}</span>
          </p>
          <button type="button" className="btn" onClick={() => show(next.stage, next.task.id)}>
            Show me
          </button>
        </div>
      ) : (
        <div className="nextup">
          <p>
            <b>Every task is done.</b> Keep your submissions tracker current and start the next story.
          </p>
        </div>
      )}
      {stages.map((s, i) => {
        const done = s.tasks.filter((t) => story.tasks[t.id] === "done").length;
        const current = i === story.stage - 1;
        return (
          <details key={s.name} className="stagebox" open={open === i} onToggle={(e) => (e.currentTarget.open ? setOpen(i) : open === i && setOpen(-1))}>
            <summary>
              <h3>
                <span className="snum">{i + 1}.</span> {s.name}
              </h3>
              {current && <span className="badge">Current stage</span>}
              <span className="count">{`${done} of ${s.tasks.length} done`}</span>
              <span className="mini" aria-hidden="true">
                <span style={{ transform: `scaleX(${done / s.tasks.length})` }} />
              </span>
            </summary>
            <p className="intro">{s.intro}</p>
            {s.tasks.map((t) => {
              const status: Status = story.tasks[t.id] ?? "open";
              return (
                <div key={t.id} id={`task-${t.id}`} className={status === "done" ? "task is-done" : "task"}>
                  <h4>{t.title}</h4>
                  <p className="why">
                    <b>Why:</b> {t.why}
                  </p>
                  <ul>
                    {t.how.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                  <p className="done">
                    <b>Done when:</b> {t.done}
                  </p>
                  {status !== "done" && looksDone.includes(t.id) && (
                    <p className="looks-done">
                      <span>Looks done: confirm?</span>{" "}
                      <button type="button" className="btn" onClick={() => void set(t.id, "done")}>
                        Confirm
                      </button>
                    </p>
                  )}
                  <div className="status-seg" role="group" aria-label={`Status of ${t.title}`}>
                    {LABELS.map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={status === value} onClick={() => status !== value && void set(t.id, value)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {current && done === s.tasks.length && story.stage < 8 && (
              <div className="nextup stage-done">
                <p>{`Every task in ${s.name} is done.`}</p>
                <button type="button" className="survey" disabled={busy} onClick={() => void onSurvey()}>
                  {`Mark stage ${story.stage} surveyed`}
                </button>
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
}
