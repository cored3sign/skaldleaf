import { FORMS, isFormat, type Format } from "../domain/pipeline";
import { isEmblemId } from "../domain/emblems";
import { PROMISES, type Goal, type PromiseRating, type Story, type StoryProblem, type TaskState } from "../domain/types";
import { parseNote, stringifyNote, updateFrontmatter } from "./frontmatter";
import type { VaultFs } from "./fs";
import { overviewMatcher, PER_STORY_KINDS, resolvePath, type FileKind, type Layout } from "./layout";
import { safeName } from "./names";

const BODY = "## Synopsis\n\n## Notes\n";
const text_ = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const readTasks = (v: unknown): Record<string, TaskState> =>
  Object.fromEntries(Object.entries(v && typeof v === "object" ? (v as Record<string, unknown>) : {}).filter((e): e is [string, TaskState] => e[1] === "doing" || e[1] === "done"));
const DATE = /^\d{4}-\d\d-\d\d$/;
const date_ = (v: unknown) => (typeof v === "string" && DATE.test(v.trim()) ? v.trim() : v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString().slice(0, 10) : undefined);
const readPromise = (v: unknown) => (PROMISES as readonly unknown[]).includes(v) ? (v as PromiseRating) : undefined;
function readGoal(v: unknown): Goal | undefined {
  if (!v || typeof v !== "object") return undefined;
  const g = v as Record<string, unknown>;
  const stage = Number(g.stage);
  if (!Number.isInteger(stage) || stage < 1 || stage > 8) return undefined;
  const by = date_(g.by);
  return by ? { stage, by } : { stage };
}
const clampStage = (n: number) => Math.min(8, Math.max(1, Math.round(n) || 1));
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export async function listStories(fs: VaultFs, layout: Layout): Promise<{ stories: Story[]; problems: StoryProblem[] }> {
  const match = overviewMatcher(layout);
  const stories: Story[] = [];
  const problems: StoryProblem[] = [];
  for (const path of await fs.list("", ["md"])) {
    const m = match.exec(path);
    if (!m) continue;
    let text: string;
    try {
      text = await fs.read(path);
    } catch {
      problems.push({ path, reason: "can't be read" });
      continue;
    }
    const note = parseNote(text);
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
      genre: text_(d.genre),
      tone: text_(d.tone),
      comps: text_(d.comps),
      tasks: readTasks(d.tasks),
      path,
      promise: readPromise(d.promise),
      promiseBy: readPromise(d.promise) ? text_(d.promise_by) : undefined,
      promiseOn: readPromise(d.promise) ? date_(d.promise_on) : undefined,
      goal: readGoal(d.goal),
      created: date_(d.created),
      emblem: isEmblemId(d.emblem) ? d.emblem : undefined,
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
  const taken = new Set(stories.map((s) => s.key));
  // A name is free only if none of its story files exist yet (leftovers, broken notes), and,
  // in some layouts, a title like "Notes" would put the overview at another story file's path.
  const clashes = async (k: string) => {
    const paths = PER_STORY_KINDS.map((kind) => resolvePath(layout, kind, { story: k }));
    const overview = paths[0].toLowerCase();
    if (paths.slice(1).some((p) => p.toLowerCase() === overview)) return true;
    for (const p of paths) if (await fs.exists(p)) return true;
    return false;
  };
  let key = safeName(input.title, taken);
  while (await clashes(key)) {
    taken.add(key);
    key = safeName(input.title, taken);
  }
  const path = resolvePath(layout, "overview", { story: key });
  const title = input.title.trim() || key;
  const data: Record<string, unknown> = { skaldleaf: "story", title, format: input.format, form: input.form, stage: 1, logline: input.logline ?? "" };
  if (input.importedFrom) data.imported_from = input.importedFrom;
  data.created = today();
  const body = input.body ? `${BODY}\n## Imported\n\n${input.body.trimEnd()}\n` : BODY;
  await fs.write(path, stringifyNote(data, body), { createNew: true });
  return { key, title, format: input.format, form: input.form, stage: 1, logline: input.logline ?? "", importedFrom: input.importedFrom, tasks: {}, path };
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

/** Sets or clears the promise rating, recording who gave it and when. */
export async function setPromise(fs: VaultFs, story: Story, rating: PromiseRating | null, by: "writer" | "Claude"): Promise<Story> {
  if (!rating) {
    await patch(fs, story, { promise: undefined, promise_by: undefined, promise_on: undefined });
    return { ...story, promise: undefined, promiseBy: undefined, promiseOn: undefined };
  }
  const on = today();
  await patch(fs, story, { promise: rating, promise_by: by, promise_on: on });
  return { ...story, promise: rating, promiseBy: by, promiseOn: on };
}

/** Saves the writer's choice of header drawing, or clears it back to automatic. */
export async function setEmblem(fs: VaultFs, story: Story, id: string | null): Promise<Story> {
  await patch(fs, story, { emblem: id ?? undefined });
  return { ...story, emblem: id ?? undefined };
}

export async function setGoal(fs: VaultFs, story: Story, goal: Goal | null): Promise<Story> {
  const value = goal ? (goal.by ? { stage: goal.stage, by: goal.by } : { stage: goal.stage }) : undefined;
  await patch(fs, story, { goal: value });
  return { ...story, goal: value };
}
