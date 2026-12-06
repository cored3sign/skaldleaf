import type { Format } from "../domain/pipeline";
import type { Story } from "../domain/types";
import { parseNote } from "./frontmatter";
import type { ImportReader, VaultFs } from "./fs";
import { resolvePath, type Layout } from "./layout";
import { createStory } from "./stories";

export const IMPORT_EXTS = ["md", "markdown", "fountain", "txt"];

export interface ImportPick {
  path: string;
  title: string;
  format: Format;
  form: string;
}

const isFountain = (name: string) => /\.fountain$/i.test(name);

/** A first guess at a file's format; the person can change it before importing. */
export function guessFormat(fileName: string, tags: string[]): Format {
  if (isFountain(fileName)) return "film";
  const t = tags.map((x) => x.toLowerCase());
  if (t.some((x) => x.includes("book") || x.includes("novel"))) return "book";
  if (t.some((x) => x.includes("game"))) return "game";
  return "film";
}

/** Tags from a Markdown file's frontmatter, as a list or a comma/space separated string. */
export function readTags(contents: string): string[] {
  const { data, error } = parseNote(contents);
  if (error) return [];
  const tags = data.tags;
  if (Array.isArray(tags)) return tags.map(String);
  if (typeof tags === "string") return tags.split(/[,\s]+/).map((x) => x.replace(/^#/, "")).filter(Boolean);
  return [];
}

/** The text that goes under "## Imported": the body without frontmatter (or the whole file if it can't be parsed). */
function importedBody(contents: string): string {
  const note = parseNote(contents);
  return (note.hasFrontmatter && !note.error ? note.body : contents).trim();
}

/** Each picked file becomes a new story. Only the file name is kept, never the original path. */
export async function importFiles(fs: VaultFs, layout: Layout, reader: ImportReader, picks: ImportPick[]): Promise<Story[]> {
  const out: Story[] = [];
  for (const pick of picks) {
    const { name, contents } = await reader.read(pick.path);
    const fountain = isFountain(name);
    const story = await createStory(fs, layout, {
      title: pick.title,
      format: pick.format,
      form: pick.form,
      importedFrom: name,
      body: fountain ? undefined : importedBody(contents) || undefined,
    });
    // createStory picked a name whose draft path is free, so this never replaces or skips a file.
    if (fountain) await fs.write(resolvePath(layout, "draft", { story: story.key }), contents, { createNew: true });
    out.push(story);
  }
  return out;
}
