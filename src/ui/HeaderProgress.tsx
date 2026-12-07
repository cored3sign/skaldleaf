import { useState } from "react";
import { goalPct, nudgeFor, projectPct, stageStats } from "../domain/nudge";
import type { Story } from "../domain/types";
import { useMomentum } from "../state/MomentumContext";
import { useVault } from "../state/VaultContext";
import { setGoal } from "../storage/stories";
import { detail } from "./sections/EditBlock";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 2027-03-01 → "1 Mar 2027". */
export const shortDate = (iso: string): string => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : iso;
};

/** The project header's percentages, its one nudge, and the milestone goal. */
export function HeaderProgress({ story, busy, onSurvey, onShow }: { story: Story; busy: boolean; onSurvey: () => void; onShow: (taskId: string) => void }) {
  const { fs, refresh } = useVault();
  const { suggested } = useMomentum();
  const mine = suggested[story.key] ?? [];
  const nudge = nudgeFor(story, mine);
  const goal = goalPct(story);
  const [editing, setEditing] = useState(false);
  const [stage, setStageN] = useState(String(Math.max(story.stage, story.goal?.stage ?? story.stage)));
  const [by, setBy] = useState(story.goal?.by ?? "");
  const [error, setError] = useState("");

  const saveGoal = async (next: Parameters<typeof setGoal>[2]) => {
    if (!fs) return;
    try {
      await setGoal(fs, story, next);
      setError("");
      setEditing(false);
      await refresh();
    } catch (e) {
      setError(`Skaldleaf couldn't save the goal. ${detail(e)}`);
    }
  };

  return (
    <section className="hprogress" aria-label="Progress">
      <p className="pcts">
        <span>{`Stage ${story.stage} · ${stageStats(story, mine).pct}%`}</span>
        <span>{`Project ${projectPct(story)}%`}</span>
      </p>
      {nudge && (
        <p className="nudge">
          <span>{nudge.text}</span>{" "}
          {nudge.kind === "stage-done" ? (
            <button type="button" className="linkish" disabled={busy} onClick={onSurvey}>
              Mark it surveyed
            </button>
          ) : (
            nudge.taskId && (
              <button type="button" className="linkish" onClick={() => onShow(nudge.taskId!)}>
                Show me
              </button>
            )
          )}
        </p>
      )}
      {editing ? (
        <form
          className="goalform"
          onSubmit={(e) => {
            e.preventDefault();
            void saveGoal({ stage: Number(stage), ...(by ? { by } : {}) });
          }}
        >
          <label htmlFor="goal-stage">Finish stage</label>
          <select id="goal-stage" className="field" value={stage} onChange={(e) => setStageN(e.target.value)}>
            {Array.from({ length: 9 - story.stage }, (_, i) => story.stage + i).map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </select>
          <label htmlFor="goal-by">By (optional)</label>
          <input id="goal-by" className="field" type="date" value={by} onChange={(e) => setBy(e.target.value)} />
          <button type="submit" className="btn primary">
            Save goal
          </button>
          <button type="button" className="btn" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      ) : story.goal ? (
        <p className="goal">
          <span>{`Goal: finish stage ${story.goal.stage}${story.goal.by ? ` by ${shortDate(story.goal.by)}` : ""} · ${goal}%`}</span>{" "}
          <button type="button" className="linkish" onClick={() => setEditing(true)}>
            Change
          </button>{" "}
          <button type="button" className="linkish" onClick={() => void saveGoal(null)}>
            Clear goal
          </button>
        </p>
      ) : (
        <button type="button" className="linkish" onClick={() => setEditing(true)}>
          Set a goal
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
