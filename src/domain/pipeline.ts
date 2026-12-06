export type Format = "film" | "book" | "game";
export const FORMATS: readonly Format[] = ["film", "book", "game"];

export const FORMAT_LABELS: Record<Format, string> = { film: "Film & TV", book: "Books", game: "Games" };

/** Eight stages per format, verbatim from docs/design.md §5. */
export const PIPELINES: Record<Format, readonly string[]> = {
  film: ["Story foundation", "Characters & theme", "Structure & treatment", "First draft", "Feedback & rewrites", "Protect your work", "Pitch package", "Send it out"],
  book: ["Premise", "Characters & world", "Outline", "Manuscript draft", "Revision & beta readers", "Edit & proofread", "Query package", "Agent submissions"],
  game: ["Concept", "World & characters", "Narrative design doc", "Branching script", "Playtest & revise", "Polish", "Pitch deck", "Publisher pitch"],
};

export const FORMS: Record<Format, readonly string[]> = {
  film: ["Feature film", "TV pilot", "Short"],
  book: ["Novel", "Novella", "Nonfiction proposal"],
  game: ["Narrative adventure", "Interactive fiction"],
};

export const isFormat = (v: unknown): v is Format => typeof v === "string" && (FORMATS as readonly string[]).includes(v);
