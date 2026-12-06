import { FORMS, isFormat, type Format } from "../domain/pipeline";
import type { Story, StoryProblem } from "../domain/types";
import { parseNote, stringifyNote, updateFrontmatter } from "./frontmatter";
import type { VaultFs } from "./fs";
import { resolvePath, type FileKind, type Layout } from "./layout";
import { safeName } from "./names";

const BODY = "## Synopsis\n\n## Notes\n";
const clampStage = (n: number) => Math.min(8, Math.max(1, Math.round(n) || 1));
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** The overview pattern as a regex; the first {story} captures the key, repeats must match it. */
function overviewMatcher(layout: Layout): RegExp {
  let first = true;
  const src = layout.overview
    .split(/(\{story\})/)
    .map((part) => {
      if (part !== "{story}") return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (first) {
        first = false;
        return "([^/]+)";
      }
      return "\\1";
    })
    .join("");
  return new RegExp(`^${src}$`);
}

export async function listStories(fs: VaultFs, layout: Layout): Promise<{ stories: Story[]; problems: StoryProblem[] }> {
  const match = overviewMatcher(layout);
  const stories: Story[] = [];
  const problems: StoryProblem[] = [];
  for (const path of await fs.list("", ["md"])) {
    const m = match.exec(path);
    if (!m) continue;
    const note = parseNote(await fs.read(path));
    if (!note.hasFrontmatter) {
      problems.push({ path, reason: "missing frontmatter" });
      continue;
    }
    if (note.error) {
      problems.push({ path, reason: "invalid frontmatter" });
      continue;
    }
    const d = note.data;
    if (!isFormat(d.format)) {
      problems.push({ path, reason: `unknown format: ${String(d.format ?? "none")}` });
      continue;
    }
    stories.push({
      key: m[1],
      title: typeof d.title === "string" && d.title.trim() ? d.title : m[1],
      format: d.format,
      form: typeof d.form === "string" ? d.form : FORMS[d.format][0],
      stage: clampStage(Number(d.stage)),
      logline: typeof d.logline === "string" ? d.logline : "",
      importedFrom: typeof d.imported_from === "string" ? d.imported_from : undefined,
      path,
    });
  }
  stories.sort((a, b) => a.title.localeCompare(b.title));
  return { stories, problems };
}

export interface NewStory {
  title: string;
  format: Format;
  form: string;
  logline?: string;
  importedFrom?: string;
  /** Imported text, placed under "## Imported". */
  body?: string;
}

/** Writes exactly one file: the story's overview note. */
export async function createStory(fs: VaultFs, layout: Layout, input: NewStory): Promise<Story> {
  const { stories } = await listStories(fs, layout);
  const key = safeName(input.title, new Set(stories.map((s) => s.key)));
  const path = resolvePath(layout, "overview", { story: key });
  const title = input.title.trim() || key;
  const data: Record<string, unknown> = { skaldleaf: "story", title, format: input.format, form: input.form, stage: 1, logline: input.logline ?? "" };
  if (input.importedFrom) data.imported_from = input.importedFrom;
  data.created = today();
  const body = input.body ? `${BODY}\n## Imported\n\n${input.body.trimEnd()}\n` : BODY;
  await fs.write(path, stringifyNote(data, body), { createNew: true });
  return { key, title, format: input.format, form: input.form, stage: 1, logline: input.logline ?? "", importedFrom: input.importedFrom, path };
}

async function patch(fs: VaultFs, story: Story, values: Record<string, unknown>) {
  await fs.write(story.path, updateFrontmatter(await fs.read(story.path), values));
}

export async function setStage(fs: VaultFs, story: Story, stage: number): Promise<Story> {
  const n = clampStage(stage);
  await patch(fs, story, { stage: n });
  return { ...story, stage: n };
}

export async function setLogline(fs: VaultFs, story: Story, logline: string): Promise<Story> {
  await patch(fs, story, { logline });
  return { ...story, logline };
}

/** Creates a story's file of the given kind the first time it's needed; returns its path. */
export async function ensureFile(fs: VaultFs, layout: Layout, kind: FileKind, story: Story, initial: string): Promise<string> {
  const path = resolvePath(layout, kind, { story: story.key });
  if (!(await fs.exists(path))) await fs.write(path, initial, { createNew: true });
  return path;
}
