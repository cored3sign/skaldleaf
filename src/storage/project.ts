import { today } from "../domain/dates";
import type { Story, TaskState } from "../domain/types";
import { parseNote, stringifyNote, updateFrontmatter } from "./frontmatter";
import type { VaultFs } from "./fs";
import { resolvePath, type Layout } from "./layout";
import { appendSection, moveSection, parseSections, removeSection, renderSection, replaceSection, type Row, type Section } from "./sections";

export type ItemKind = "bible" | "characters" | "scenes" | "plotlines";

export interface BibleSection {
  title: string;
  /** The section's Markdown, heading excluded. */
  body: string;
  index: number;
}
export interface Character {
  title: string;
  role: string;
  text: string;
  page: Row[];
  beneath: Row[];
  instanceOf?: string;
  overrides: string[];
  detached: boolean;
  detachNote?: string;
  /** Every meta line as written, so a save keeps keys Skaldleaf doesn't know. */
  meta: Record<string, string>;
  index: number;
}
export interface SceneCard {
  title: string;
  slug?: string;
  act?: string;
  what: string;
  detail: string;
  beneath: string;
  text: string;
  /** The section's meta and rows as written, so a save keeps what the card doesn't show. */
  meta: Record<string, string>;
  rows: { page: Row[]; beneath: Row[] };
  index: number;
}
export interface Plotline {
  title: string;
  text: string;
  beats: string[];
  meta: Record<string, string>;
  index: number;
}
export interface ProjectNote {
  where: string;
  date: string;
  text: string;
}
export interface Submission {
  where: string;
  type: string;
  status: string;
  sent: string;
  deadline: string;
  response: string;
  followUp: string;
  /** Columns Skaldleaf doesn't know, by header, kept on save. */
  extra?: Record<string, string>;
}
export interface VersionInfo {
  n: number;
  date: string;
  note: string;
}
export interface Project {
  story: Story;
  synopsis: string;
  landmarks: string[];
  /** The Landmarks section as written, for editing without losing a lead sentence or the writer's markers. */
  landmarksText: string;
  imported: string;
  bible: BibleSection[];
  characters: Character[];
  scenes: SceneCard[];
  plotlines: Plotline[];
  notes: ProjectNote[];
  submissions: Submission[];
  draft: string | null;
  versions: VersionInfo[];
}

const detail = (e: unknown) => (e instanceof Error ? e.message : String(e));
export { today };
const versionsDir = (story: Story) => `.skaldleaf/versions/${story.key}`;
const eolOf = (s: string) => (s.includes("\r\n") ? "\r\n" : "\n");

async function readIf(fs: VaultFs, path: string): Promise<string | null> {
  if (!(await fs.exists(path))) return null;
  try {
    return await fs.read(path);
  } catch (e) {
    throw new Error(`Skaldleaf couldn't read ${path}. ${detail(e)}`);
  }
}

/** Frontmatter block (kept byte for byte) and body of a note. */
function splitNote(text: string): { head: string; body: string } {
  const { body, hasFrontmatter } = parseNote(text);
  if (!hasFrontmatter || !text.endsWith(body)) return { head: "", body: text };
  return { head: text.slice(0, text.length - body.length), body };
}

/** A section's own Markdown, heading line excluded. */
function raw(body: string, s: Section): string {
  const chunk = body.slice(s.start, s.end);
  const nl = chunk.indexOf("\n");
  return (nl < 0 ? "" : chunk.slice(nl + 1)).replace(/\r\n/g, "\n").trim();
}
const find = (sections: Section[], title: string) => sections.findIndex((s) => s.title.toLowerCase() === title.toLowerCase());
const rowValue = (rows: Row[], field: string) => rows.find((r) => r.field.toLowerCase() === field.toLowerCase())?.value ?? "";
const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/;
const bullets = (text: string) => text.split("\n").filter((l) => ITEM.test(l)).map((l) => l.replace(ITEM, "").trim());

const NOTE = /^- \*\*(.+?)\*\* \((\d{4}-\d{2}-\d{2})\):\s?(.*)$/;
function parseNotes(text: string): ProjectNote[] {
  const notes: ProjectNote[] = [];
  for (const line of text.split("\n")) {
    const m = line.match(NOTE);
    if (m) notes.push({ where: m[1], date: m[2], text: m[3] });
    else if (notes.length && /^\s+\S/.test(line)) notes[notes.length - 1].text += `\n${line.trim()}`;
  }
  return notes;
}

type SubField = Exclude<keyof Submission, "extra">;
const SUB_FIELDS: SubField[] = ["where", "type", "status", "sent", "deadline", "response", "followUp"];
const SUB_LABELS = ["Where", "Type", "Status", "Sent", "Deadline", "Response", "Follow-up"];
const fieldOf = (header: string): SubField | undefined => {
  const h = header.toLowerCase().replace(/[^a-z]/g, "");
  return SUB_FIELDS.find((f) => f.toLowerCase() === h);
};
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
/** The first Markdown table in `lines` (outer pipes optional): its line range and headers. */
function findTable(lines: string[]): { start: number; end: number; headers: string[] } | null {
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].includes("|") || !SEP.test(lines[i + 1])) continue;
    let end = i + 2;
    while (end < lines.length && lines[end].trim() && lines[end].includes("|")) end++;
    return { start: i, end, headers: cells(lines[i]) };
  }
  return null;
}
function parseSubmissions(text: string): Submission[] {
  const lines = text.split("\n");
  const t = findTable(lines);
  if (!t) return [];
  return lines.slice(t.start + 2, t.end).map((l) => {
    const c = cells(l);
    const row = Object.fromEntries(SUB_FIELDS.map((f) => [f, ""])) as unknown as Submission;
    t.headers.forEach((h, i) => {
      const f = fieldOf(h);
      if (f) row[f] = c[i] ?? "";
      else if (h) row.extra = { ...row.extra, [h]: c[i] ?? "" };
    });
    return row;
  });
}
const cell = (v: string) => v.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");

export async function loadProject(fs: VaultFs, layout: Layout, story: Story): Promise<Project> {
  const pathOf = (kind: Parameters<typeof resolvePath>[1]) => resolvePath(layout, kind, { story: story.key });
  const overview = splitNote((await readIf(fs, story.path)) ?? "").body;
  const ov = parseSections(overview).sections;
  const ovRaw = (title: string) => {
    const i = find(ov, title);
    return i < 0 ? "" : raw(overview, ov[i]);
  };
  const side = async (kind: ItemKind | "notes") => {
    const text = await readIf(fs, pathOf(kind));
    const body = text === null ? "" : splitNote(text).body;
    return { body, sections: parseSections(body).sections };
  };
  const [bible, chars, scenes, plots, notesFile] = await Promise.all([side("bible"), side("characters"), side("scenes"), side("plotlines"), side("notes")]);
  const notesIdx = find(notesFile.sections, "Project notes");
  const subsIdx = find(notesFile.sections, "Submissions");
  const versionsText = await readIf(fs, `${versionsDir(story)}/versions.json`);
  let versions: VersionInfo[] = [];
  try {
    const parsed: unknown = versionsText ? JSON.parse(versionsText) : [];
    if (Array.isArray(parsed)) versions = parsed.filter((v) => v && typeof v.n === "number").map((v) => ({ n: v.n, date: String(v.date ?? ""), note: String(v.note ?? "") }));
  } catch {
    versions = [];
  }
  return {
    story,
    synopsis: ovRaw("Synopsis"),
    landmarks: bullets(ovRaw("Landmarks")),
    landmarksText: ovRaw("Landmarks"),
    imported: ovRaw("Imported"),
    bible: bible.sections.map((s, index) => ({ title: s.title, body: raw(bible.body, s), index })),
    characters: chars.sections.map((s, index) => ({
      title: s.title,
      role: s.meta.role ?? "",
      text: s.rest,
      page: s.page,
      beneath: s.beneath,
      instanceOf: s.meta.instance_of || undefined,
      overrides: (s.meta.overrides ?? "").split(",").map((x) => x.trim()).filter(Boolean),
      detached: s.meta.detached === "true",
      detachNote: s.meta.detach_note || undefined,
      meta: s.meta,
      index,
    })),
    scenes: scenes.sections.map((s, index) => ({
      title: s.title,
      slug: s.meta.slug || undefined,
      act: s.meta.act || undefined,
      what: rowValue(s.page, "What happens"),
      detail: rowValue(s.page, "Background detail"),
      beneath: rowValue(s.beneath, "Beneath"),
      text: s.rest,
      meta: s.meta,
      rows: { page: s.page, beneath: s.beneath },
      index,
    })),
    plotlines: plots.sections.map((s, index) => ({ title: s.title, text: s.text, beats: s.list, meta: s.meta, index })),
    notes: notesIdx < 0 ? [] : parseNotes(raw(notesFile.body, notesFile.sections[notesIdx])),
    submissions: subsIdx < 0 ? [] : parseSubmissions(raw(notesFile.body, notesFile.sections[subsIdx])),
    draft: await readIf(fs, pathOf("draft")),
    versions,
  };
}

/** Rewrites the body of a story's side file, creating it (with a small frontmatter) on first use. */
async function editSide(fs: VaultFs, layout: Layout, story: Story, kind: ItemKind | "notes", edit: (body: string) => string): Promise<void> {
  const path = resolvePath(layout, kind, { story: story.key });
  const text = await readIf(fs, path);
  if (text === null) {
    await fs.write(path, stringifyNote({ skaldleaf: kind, story: story.title }, `\n${edit("")}`), { createNew: true });
    return;
  }
  const { head, body } = splitNote(text);
  await fs.write(path, head + edit(body));
}

/** A character back to its section text, keeping unknown meta keys and their order. */
export function renderCharacter(c: Omit<Character, "index">): string {
  const meta: Record<string, string> = { ...c.meta };
  const set = (k: string, v: string | undefined) => {
    if (v) meta[k] = v.replace(/\r?\n/g, " ");
    else delete meta[k];
  };
  set("role", c.role.trim());
  set("instance_of", c.instanceOf);
  set("overrides", c.overrides.join(", "));
  set("detached", c.detached ? "true" : undefined);
  set("detach_note", c.detachNote?.trim());
  const clean = (rows: Row[]) => rows.map((r) => ({ field: r.field, value: r.value.replace(/\r?\n/g, " ") }));
  return renderSection({ title: c.title.trim() || "Unnamed", meta, text: c.text, page: clean(c.page), beneath: clean(c.beneath) });
}

const oneLine = (v: string) => v.replace(/\r?\n/g, " ").trim();

/** Sets a row by field name (any case), keeping its place; adds it at the end when it's new and not blank. */
function setRow(rows: Row[], field: string, value: string): Row[] {
  const i = rows.findIndex((r) => r.field.toLowerCase() === field.toLowerCase());
  if (i >= 0) return rows.map((r, j) => (j === i ? { ...r, value: oneLine(value) } : r));
  return value.trim() ? [...rows, { field, value: oneLine(value) }] : rows;
}

export type SceneInput = Pick<SceneCard, "title" | "slug" | "act" | "what" | "detail" | "beneath"> & Partial<Pick<SceneCard, "text" | "meta" | "rows">>;

/** A scene card back to its section text, keeping rows and meta the card doesn't show. */
export function renderScene(c: SceneInput): string {
  const meta: Record<string, string> = { ...(c.meta ?? {}) };
  for (const [k, v] of [["slug", c.slug], ["act", c.act]] as const) {
    if (v?.trim()) meta[k] = oneLine(v);
    else delete meta[k];
  }
  const page = setRow(setRow(c.rows?.page ?? [], "What happens", c.what), "Background detail", c.detail);
  const beneath = setRow(c.rows?.beneath ?? [], "Beneath", c.beneath);
  return renderSection({ title: oneLine(c.title) || "Untitled scene", meta, text: c.text, page, beneath });
}

export function renderPlotline(p: Pick<Plotline, "title" | "text" | "beats"> & Partial<Pick<Plotline, "meta">>): string {
  return renderSection({ title: oneLine(p.title) || "Untitled thread", meta: p.meta, text: p.text, list: p.beats.map(oneLine).filter(Boolean) });
}

/** Moves an item to a new place in its file, text untouched. */
export async function moveItem(fs: VaultFs, layout: Layout, story: Story, kind: ItemKind, from: number, to: number): Promise<void> {
  await editSide(fs, layout, story, kind, (body) => moveSection(body, from, to));
}

/** Writes one item: `index` null appends a new section. */
export async function saveSection(fs: VaultFs, layout: Layout, story: Story, kind: ItemKind, index: number | null, section: string): Promise<void> {
  await editSide(fs, layout, story, kind, (body) => (index === null ? appendSection(body, section) : replaceSection(body, index, section)));
}

export async function removeItem(fs: VaultFs, layout: Layout, story: Story, kind: ItemKind, index: number): Promise<void> {
  await editSide(fs, layout, story, kind, (body) => removeSection(body, index));
}

/** Sets a named section of a body, inserting it after `after` (or first) when it's missing. */
function setNamed(body: string, title: string, content: string, after?: string): string {
  const eol = eolOf(body);
  const next = `## ${title}${eol}${content.trim() ? `${eol}${content.trim().replace(/\r?\n/g, eol)}${eol}` : ""}`;
  const { sections } = parseSections(body);
  const i = find(sections, title);
  if (i >= 0) return replaceSection(body, i, next);
  const a = after ? find(sections, after) : -1;
  const at = a >= 0 ? sections[a].end : sections[0]?.start ?? body.length;
  const before = body.slice(0, at);
  const pad = before && !before.endsWith(eol + eol) ? (before.endsWith(eol) ? eol : eol + eol) : "";
  const tail = body.slice(at);
  return before + pad + next + (tail ? eol + tail : "");
}

export async function saveOverviewSection(fs: VaultFs, story: Story, title: "Synopsis" | "Landmarks", content: string): Promise<void> {
  const text = await fs.read(story.path);
  const { head, body } = splitNote(text);
  await fs.write(story.path, head + setNamed(body, title, content, title === "Landmarks" ? "Synopsis" : undefined));
}

/** Puts a paragraph first under the overview's "## Notes" heading, adding the section when it's missing. */
export async function addOverviewNote(fs: VaultFs, story: Story, paragraph: string): Promise<void> {
  const text = await fs.read(story.path);
  const { head, body } = splitNote(text);
  const sections = parseSections(body).sections;
  const i = find(sections, "Notes");
  const existing = i >= 0 ? raw(body, sections[i]) : "";
  const content = existing ? `${paragraph.trim()}\n\n${existing}` : paragraph.trim();
  const after = sections.length ? sections[sections.length - 1].title : undefined;
  await fs.write(story.path, head + setNamed(body, "Notes", content, i >= 0 ? undefined : after));
}

export async function addNote(fs: VaultFs, layout: Layout, story: Story, note: Omit<ProjectNote, "date">): Promise<void> {
  const where = note.where.replace(/\*\*/g, "").trim() || "Whole project";
  const line = `- **${where}** (${today()}): ${note.text.trim().replace(/\r?\n/g, " ")}`;
  await editSide(fs, layout, story, "notes", (body) => {
    const sections = parseSections(body).sections;
    const i = find(sections, "Project notes");
    const existing = i >= 0 ? raw(body, sections[i]) : "";
    return setNamed(body, "Project notes", existing ? `${line}\n${existing}` : line);
  });
}

export async function saveSubmissions(fs: VaultFs, layout: Layout, story: Story, rows: Submission[]): Promise<void> {
  await editSide(fs, layout, story, "notes", (body) => {
    // Only the table changes: text around it, the writer's column order and unknown columns stay.
    const sections = parseSections(body).sections;
    const i = find(sections, "Submissions");
    const current = i < 0 ? "" : raw(body, sections[i]);
    const lines = current ? current.split("\n") : [];
    const t = findTable(lines);
    const headers = t ? [...t.headers] : [...SUB_LABELS];
    SUB_FIELDS.forEach((f, k) => {
      if (!headers.some((h) => fieldOf(h) === f)) headers.push(SUB_LABELS[k]);
    });
    for (const r of rows) for (const h of Object.keys(r.extra ?? {})) if (!headers.includes(h)) headers.push(h);
    const value = (r: Submission, h: string) => {
      const f = fieldOf(h);
      return cell(f ? r[f] : (r.extra?.[h] ?? ""));
    };
    const table = [`| ${headers.join(" | ")} |`, `|${" --- |".repeat(headers.length)}`, ...rows.map((r) => `| ${headers.map((h) => value(r, h)).join(" | ")} |`)];
    const content = t ? [...lines.slice(0, t.start), ...table, ...lines.slice(t.end)].join("\n") : [current, table.join("\n")].filter(Boolean).join("\n\n");
    return setNamed(body, "Submissions", content, "Project notes");
  });
}

/** The draft as it is on disk now; null when there isn't one yet. */
export async function readDraft(fs: VaultFs, layout: Layout, story: Story): Promise<string | null> {
  return readIf(fs, resolvePath(layout, "draft", { story: story.key }));
}

export async function saveDraft(fs: VaultFs, layout: Layout, story: Story, text: string): Promise<void> {
  await fs.write(resolvePath(layout, "draft", { story: story.key }), text);
}

async function readVersions(fs: VaultFs, story: Story): Promise<VersionInfo[]> {
  const text = await readIf(fs, `${versionsDir(story)}/versions.json`);
  try {
    const v: unknown = text ? JSON.parse(text) : [];
    return Array.isArray(v) ? (v as VersionInfo[]) : [];
  } catch {
    return [];
  }
}

export async function saveVersion(fs: VaultFs, story: Story, text: string, note: string): Promise<VersionInfo> {
  const list = await readVersions(fs, story);
  const info: VersionInfo = { n: list.reduce((m, v) => Math.max(m, v.n), 0) + 1, date: today(), note: note.trim() };
  await fs.write(`${versionsDir(story)}/v${info.n}.fountain`, text, { createNew: true });
  await fs.write(`${versionsDir(story)}/versions.json`, JSON.stringify([...list, info], null, 2));
  return info;
}

export async function readVersion(fs: VaultFs, story: Story, n: number): Promise<string> {
  return fs.read(`${versionsDir(story)}/v${n}.fountain`);
}

export async function setTask(fs: VaultFs, story: Story, id: string, status: TaskState | "open"): Promise<Story> {
  const tasks = { ...story.tasks };
  if (status === "open") delete tasks[id];
  else tasks[id] = status;
  const text = await fs.read(story.path);
  await fs.write(story.path, updateFrontmatter(text, { tasks }));
  return { ...story, tasks };
}
