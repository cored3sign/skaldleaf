// What a story's files show, boiled down to the numbers momentum needs (suggested tasks, credit, readiness).
import type { Project } from "../storage/project";
import { pageCount } from "./fountain";

export interface StoryFacts {
  words: number;
  /** Estimated pages, fractional (see fountain.ts). */
  pages: number;
  /** The draft ends on THE END, FADE OUT. or FADE TO BLACK. */
  ended: boolean;
  titlePage: boolean;
  characters: number;
  named: number;
  withWant: number;
  withNeed: number;
  scenes: number;
  plotlines: number;
  synopsisWords: number;
  landmarks: number;
  submissions: number;
  versions: number;
}

export const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

const ENDING = /^>?\s*(the end|fade out\.?|fade to black\.?)\s*<?$/i;

function lastLine(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines[lines.length - 1] ?? "";
}

/** True when a Fountain draft ends on THE END, FADE OUT. or FADE TO BLACK. */
export const draftEnded = (text: string): boolean => ENDING.test(lastLine(text));

export function factsOf(p: Project): StoryFacts {
  const draft = p.draft ?? "";
  const has = (field: RegExp) => p.characters.filter((c) => [...c.page, ...c.beneath].some((r) => field.test(r.field.trim()) && r.value.trim())).length;
  return {
    words: wordCount(draft),
    pages: draft.trim() ? pageCount(draft) : 0,
    ended: draftEnded(draft),
    titlePage: /^\s*title\s*:/i.test(draft),
    characters: p.characters.length,
    named: p.characters.filter((c) => c.title.trim()).length,
    withWant: has(/^wants?$/i),
    withNeed: has(/^needs?$/i),
    scenes: p.scenes.length,
    plotlines: p.plotlines.length,
    synopsisWords: wordCount(p.synopsis),
    landmarks: p.landmarks.length,
    submissions: p.submissions.filter((s) => s.where.trim()).length,
    versions: p.versions.length,
  };
}
