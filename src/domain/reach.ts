// Within reach: the stories closest to their next milestone (momentum design, "Within reach").
import type { Submission } from "../storage/project";
import { daysLeft } from "./dates";
import { GUIDES } from "./guides";
import type { LogEntry } from "./logbook";
import { nudgeFor, stageStats, type Nudge } from "./nudge";
import type { PromiseRating, Story } from "./types";

const SENT = new Set(["sent", "submitted", "under review", "accepted", "rejected", "declined", "passed"]);
const RESPONSES = new Set(["accepted", "rejected", "declined", "passed"]);
export const isSent = (status: string): boolean => SENT.has(status.trim().toLowerCase());
export const isResponse = (status: string): boolean => RESPONSES.has(status.trim().toLowerCase());

export interface Deadline {
  story: string;
  where: string;
  days: number;
}

/** Deadlines still ahead (today included) on rows not yet sent, nearest first. Passed ones are never shown. */
export function openDeadlines(storyKey: string, rows: Submission[], now: string): Deadline[] {
  return rows
    .map((r) => ({ story: storyKey, where: r.where.trim() || "A submission", days: daysLeft(r.deadline, now), sent: isSent(r.status) }))
    .filter((d): d is Deadline & { sent: boolean } => d.days !== null && d.days >= 0 && !d.sent)
    .sort((a, b) => a.days - b.days)
    .map(({ story, where, days }) => ({ story, where, days }));
}

export interface ReachItem {
  story: Story;
  line: string;
  nudge: Nudge | null;
  deadline?: Deadline;
}

export interface ReachInput {
  stories: Story[];
  suggested: Record<string, string[]>;
  deadlines: Record<string, Deadline[]>;
  log: LogEntry[];
  /** Today; deadlines already carry their day counts. */
  now: string;
}

const RANK: Record<PromiseRating | "none", number> = { push: 0, none: 1, develop: 2, backburner: 3 };
const SOON = 14;
export const closes = (d: Pick<Deadline, "days">) => (d.days === 0 ? "closes today" : d.days === 1 ? "closes tomorrow" : `closes in ${d.days} days`);
const tasks = (n: number) => `${n} task${n === 1 ? "" : "s"}`;

export function withinReach({ stories, suggested, deadlines, log }: ReachInput): ReachItem[] {
  const touched = new Map<string, string>();
  for (const e of log) if ((touched.get(e.story) ?? "") < e.date) touched.set(e.story, e.date);
  const rows = stories.flatMap((story) => {
    const sug = suggested[story.key] ?? [];
    const stats = stageStats(story, sug);
    const deadline = (deadlines[story.key] ?? []).find((d) => d.days <= SOON && d.days >= 0);
    if (story.stage === 8 && stats.done === stats.total) return [];
    const moving = Object.values(story.tasks).includes("done") || sug.length > 0;
    if (!deadline && (!moving || story.promise === "backburner")) return [];
    const name = GUIDES[story.format].stages[story.stage - 1].name;
    const line = deadline
      ? `${story.title}: ${deadline.where} ${closes(deadline)}`
      : stats.done === stats.total
        ? `${story.title}: ${name} is done. Mark it surveyed?`
        : stats.open.length === 0
          ? `${story.title}: confirm ${tasks(stats.suggested.length)} to finish ${name}`
          : `${story.title}: ${tasks(stats.open.length)} from finishing ${name}`;
    const when = touched.get(story.title) ?? story.created ?? "";
    return [{ item: { story, line, nudge: nudgeFor(story, sug), ...(deadline ? { deadline } : {}) }, deadline, left: stats.open.length, rank: RANK[story.promise ?? "none"], when }];
  });
  rows.sort(
    (a, b) =>
      (a.deadline ? 0 : 1) - (b.deadline ? 0 : 1) ||
      (a.deadline && b.deadline ? a.deadline.days - b.deadline.days : 0) ||
      a.left - b.left ||
      a.rank - b.rank ||
      b.when.localeCompare(a.when) ||
      a.item.story.title.localeCompare(b.item.story.title),
  );
  return rows.slice(0, 3).map((r) => r.item);
}
