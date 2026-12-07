// Percentages and the "Almost there" nudge. Both count confirmed (done) tasks only.
import { GUIDES, progress, type Task } from "./guides";
import type { Story } from "./types";

export interface StageStats {
  total: number;
  done: number;
  /** Not done and not suggested, in guide order. */
  open: Task[];
  /** Not done, but the files suggest they are. */
  suggested: Task[];
  pct: number;
}

export function stageStats(story: Story, suggested: string[]): StageStats {
  const tasks = GUIDES[story.format].stages[story.stage - 1].tasks;
  const left = tasks.filter((t) => story.tasks[t.id] !== "done");
  const done = tasks.length - left.length;
  return { total: tasks.length, done, open: left.filter((t) => !suggested.includes(t.id)), suggested: left.filter((t) => suggested.includes(t.id)), pct: Math.round((done / tasks.length) * 100) };
}

export const projectPct = (story: Story): number => Math.round(progress(story.format, story.tasks) * 100);

/** Share of the tasks in stages 1 to the goal's stage that are done, 0–100; null without a goal. */
export function goalPct(story: Story): number | null {
  if (!story.goal) return null;
  const tasks = GUIDES[story.format].stages.slice(0, story.goal.stage).flatMap((s) => s.tasks);
  return Math.round((tasks.filter((t) => story.tasks[t.id] === "done").length / tasks.length) * 100);
}

export interface Nudge {
  kind: "stage-done" | "confirm" | "tasks-left" | "goal";
  text: string;
  taskId?: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** At most one nudge per story: the nearest finish line. */
export function nudgeFor(story: Story, suggested: string[]): Nudge | null {
  const name = GUIDES[story.format].stages[story.stage - 1].name;
  const s = stageStats(story, suggested);
  if (s.done === s.total) return story.stage < 8 ? { kind: "stage-done", text: "Stage done! Mark it surveyed?" } : null;
  if (s.open.length === 0) return { kind: "confirm", text: `Almost there! Confirm ${plural(s.suggested.length, "task")} to finish ${name}.`, taskId: s.suggested[0].id };
  if (s.open.length <= 2) return { kind: "tasks-left", text: `Almost there! ${plural(s.open.length, "task")} left in ${name}: ${s.open[0].title}.`, taskId: s.open[0].id };
  const g = goalPct(story);
  if (g !== null && g >= 80 && g < 100 && story.goal) return { kind: "goal", text: `Almost there! ${g}% of the way to finishing stage ${story.goal.stage}.` };
  return null;
}
