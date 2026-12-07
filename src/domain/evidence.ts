// Evidence checks: guide tasks whose result is visible in the story's files. Conservative on purpose:
// missing a done task is better than suggesting an undone one. Nothing here ever ticks a task.
import type { StoryFacts } from "./facts";
import { GUIDES } from "./guides";
import type { Story } from "./types";
import { wordCount } from "./facts";

type Check = (s: Story, f: StoryFacts) => boolean;

export const countComparables = (comps: string | undefined): number => (comps ?? "").split(/,|;|\/| meets | and /i).map((c) => c.trim()).filter(Boolean).length;

const logline: Check = (s) => wordCount(s.logline) >= 15;
const synopsis: Check = (_, f) => f.synopsisWords >= 150;
const genre: Check = (s) => !!s.genre?.trim() && !!s.tone?.trim();
const comps: Check = (s) => countComparables(s.comps) >= 2;
const names: Check = (_, f) => f.named >= 2;
const target: Check = (_, f) => f.submissions >= 1;

const EVIDENCE: Record<string, Check> = {
  logline,
  premise: logline,
  hook: logline,
  synopsis,
  synopsis2: synopsis,
  genre,
  category: genre,
  comps,
  bookcomps: comps,
  names,
  cast: names,
  gamecast: names,
  bios: (_, f) => f.withWant >= 2 && f.withNeed >= 2,
  outline: (_, f) => f.scenes >= 20,
  chapters: (_, f) => f.scenes >= 20,
  write: (s, f) => s.format === "film" && f.ended,
  titlepage: (_, f) => f.titlePage,
  targets: target,
  agentlist: target,
  targets2: target,
};

/** Ids of the story's tasks that look done in its files but aren't ticked. */
export function lookDone(story: Story, f: StoryFacts): string[] {
  return GUIDES[story.format].stages.flatMap((st) => st.tasks.map((t) => t.id)).filter((id) => story.tasks[id] !== "done" && EVIDENCE[id]?.(story, f));
}
