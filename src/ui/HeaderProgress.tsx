import { useState } from "react";
import { today } from "../domain/dates";
import { goalPct, nudgeFor, projectPct, stageStats } from "../domain/nudge";
import { PIPELINES } from "../domain/pipeline";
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

/** Four weeks from today, as an ISO date: a sensible first guess the writer adjusts. */
const inFourWeeks = (): string => {
  const [y, m, d] = today().split("-").map(Number);
  const t = new Date(y, m - 1, d + 28);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

/** The project header's percentages, its one nudge, and the milestone goal. */
export function HeaderProgress({ story, busy, onSurvey, onShow }: { story: Story; busy: boolean; onSurvey: () => void; onShow: (taskId: string) => void }) {
  const { fs, refresh } = useVault();
  const { suggested } = useMomentum();
  const mine = suggested[story.key] ?? [];
  const nudge = nudgeFor(story, mine);
  const goal = goalPct(story);
  const stages = PIPELINES[story.format];
  const [editing, setEditing] = useState(false);
  const [stage, setStageN] = useState(String(Math.max(story.stage, story.goal?.stage ?? story.stage)));
  const [by, setBy] = useState(story.goal?.by ?? "");
  const [dated, setDated] = useState(Boolean(story.goal?.by));
  const [error, setError] = useState("");

  /** Opens the form on the saved goal, or on the current stage with no date. */
  const openForm = () => {
    setStageN(String(Math.max(story.stage, story.goal?.stage ?? story.stage)));
    setBy(story.goal?.by ?? "");
    setDated(Boolean(story.goal?.by));
    setEditing(true);
  };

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
          aria-label="Milestone goal"
          onSubmit={(e) => {
            e.preventDefault();
            void saveGoal({ stage: Number(stage), ...(dated && by ? { by } : {}) });
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
        >
          <label htmlFor="goal-stage">Finish</label>
          <select id="goal-stage" className="gsel" autoFocus value={stage} onChange={(e) => setStageN(e.target.value)}>
            {Array.from({ length: 9 - story.stage }, (_, i) => story.stage + i).map((n) => (
              <option key={n} value={String(n)}>
                {`${n} · ${stages[n - 1]}`}
              </option>
            ))}
          </select>
          {dated ? (
            <>
              <label htmlFor="goal-by">By</label>
              <input id="goal-by" className="gdate" type="date" value={by} onChange={(e) => setBy(e.target.value)} />
              <button type="button" className="linkish" onClick={() => setDated(false)}>
                Remove date
              </button>
            </>
          ) : (
            <button
              type="button"
              className="linkish"
              onClick={() => {
                if (!by) setBy(inFourWeeks());
                setDated(true);
              }}
            >
              Add a date
            </button>
          )}
          <span className="gactions">
            <button type="button" className="btn quiet" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn primary">
              Save goal
            </button>
          </span>
        </form>
      ) : story.goal ? (
        <p className="goal">
          <span>{`Goal: finish ${stages[story.goal.stage - 1] ?? `stage ${story.goal.stage}`}${story.goal.by ? ` by ${shortDate(story.goal.by)}` : ""} · ${goal}%`}</span>{" "}
          <button type="button" className="linkish" onClick={openForm}>
            Change
          </button>{" "}
          <button type="button" className="linkish" onClick={() => void saveGoal(null)}>
            Clear goal
          </button>
        </p>
      ) : (
        <button type="button" className="linkish" onClick={openForm}>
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
