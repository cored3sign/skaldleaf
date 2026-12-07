// Credit for work done in other apps: compare what the files show now with what they showed last time.
// Only increases count; cutting is never a loss. With no earlier snapshot, nothing is credited.
import type { StoryFacts } from "./facts";
import { GUIDES } from "./guides";
import type { LogEntry } from "./logbook";
import type { Format } from "./pipeline";
import type { Story } from "./types";

export interface SnapshotEntry {
  title: string;
  format: Format;
  tasks: Record<string, string>;
  facts: StoryFacts;
  synopsis: boolean;
  logline: boolean;
}
export type Snapshot = Record<string, SnapshotEntry>;

export function takeSnapshot(stories: Story[], facts: Record<string, StoryFacts>): Snapshot {
  const out: Snapshot = {};
  for (const s of stories) {
    const f = facts[s.key];
    if (f) out[s.key] = { title: s.title, format: s.format, tasks: { ...s.tasks }, facts: f, synopsis: f.synopsisWords > 0, logline: !!s.logline.trim() };
  }
  return out;
}

const SUFFIX = "(written outside Skaldleaf)";
const count = (n: number, one: string, many = `${one}s`) => `${n} new ${n === 1 ? one : many}`;

export function outsideCredit(prev: Snapshot | null, next: Snapshot, date: string): LogEntry[] {
  if (!prev) return [];
  const out: LogEntry[] = [];
  for (const [key, now] of Object.entries(next)) {
    const was = prev[key];
    if (!was) continue;
    const lines: string[] = [];
    const words = now.facts.words - was.facts.words;
    const pages = Math.floor(now.facts.pages) - Math.floor(was.facts.pages);
    if (pages >= 1) lines.push(`${count(Math.max(words, 0), "draft word")}, ${count(pages, "draft page")}`);
    else if (words >= 50) lines.push(count(words, "draft word"));
    const more = (k: keyof StoryFacts) => Math.max(0, Number(now.facts[k]) - Number(was.facts[k]));
    if (more("scenes")) lines.push(count(more("scenes"), "scene card"));
    if (more("characters")) lines.push(count(more("characters"), "character"));
    if (more("plotlines")) lines.push(count(more("plotlines"), "plotline"));
    if (now.synopsis && !was.synopsis) lines.push("Synopsis written");
    if (now.logline && !was.logline) lines.push("Logline written");
    for (const st of GUIDES[now.format].stages) for (const t of st.tasks) if (now.tasks[t.id] === "done" && was.tasks[t.id] !== "done") lines.push(`Task done: ${t.title}`);
    out.push(...lines.map((text) => ({ date, story: now.title, text: `${text} ${SUFFIX}` })));
  }
  return out;
}
