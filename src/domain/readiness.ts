// Pitch readiness: what a funder, lab, agent or studio expects to see. It measures readiness, never quality.
import { countComparables } from "./evidence";
import { wordCount, type StoryFacts } from "./facts";
import type { Story } from "./types";

export interface ReadinessItem {
  label: string;
  ok: boolean;
  /** The next step when it isn't done yet. */
  next: string;
}

/** Usual page ranges for a screenplay draft, by form. */
const PAGES: Record<string, [number, number]> = { "Feature film": [85, 125], "TV pilot": [25, 65], Short: [1, 40] };

export function readiness(story: Story, f: StoryFacts): ReadinessItem[] {
  const words = wordCount(story.logline);
  const items: ReadinessItem[] = [
    { label: "Logline of 15–45 words", ok: words >= 15 && words <= 45, next: words > 45 ? "Trim the logline to 45 words or fewer." : "Grow the logline to at least 15 words: who wants what, and what stands in the way." },
    { label: "Synopsis of 150+ words", ok: f.synopsisWords >= 150, next: "Write a synopsis of at least 150 words, ending included." },
    { label: "Genre and tone", ok: !!story.genre?.trim() && !!story.tone?.trim(), next: "Name the genre and describe the tone in a phrase." },
    { label: "Two or more comps", ok: countComparables(story.comps) >= 2, next: "Add at least two comparable titles from the last ten years." },
    { label: "Named characters with a want", ok: f.named >= 2 && f.withWant >= 1, next: "Name your main characters and give each a want." },
  ];
  if (story.format === "film") {
    const [lo, hi] = PAGES[story.form] ?? PAGES["Feature film"];
    const form = (PAGES[story.form] ? story.form : "Feature film").toLowerCase();
    const pages = Math.round(f.pages);
    items.push({
      label: `Draft of ${lo}–${hi} pages`,
      ok: f.pages >= lo && f.pages <= hi,
      next: pages > 0 ? `Your draft is about ${pages} pages; ${lo}–${hi} is usual for a ${form}.` : `Write the draft: ${lo}–${hi} pages is usual for a ${form}.`,
    });
  }
  items.push({ label: "A submission target", ok: f.submissions >= 1, next: "Add one place to send it in Submissions." });
  return items;
}
