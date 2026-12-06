import type { Format } from "../domain/pipeline";

/** Map tints per format, from the design tokens. */
export const FORMAT_TINTS: Record<Format, { tint: string; deep: string }> = {
  film: { tint: "var(--film)", deep: "var(--film-d)" },
  book: { tint: "var(--book)", deep: "var(--book-d)" },
  game: { tint: "var(--game)", deep: "var(--game-d)" },
};
