// The library: characters, plot devices, scenes and lines kept once and reused across stories.
// A story's copy points back with `instance_of: Library/<Kind>#<Title>`; it follows the library
// except for the fields it overrides, until it is detached into a one-off.
import type { Story } from "../domain/types";
import type { VaultFs } from "./fs";
import { stringifyNote } from "./frontmatter";
import { resolvePath, type Layout } from "./layout";
import { addNote, renderCharacter, renderPlotline, renderScene, saveSection, type Character } from "./project";
import { appendSection, parseSections, replaceSection, type Row } from "./sections";

export const LIBRARY_KINDS = ["Characters", "Plot devices", "Scenes", "Dialogue", "Themes & symbols"] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];

export interface LibraryItem {
  kind: LibraryKind;
  title: string;
  text: string;
  meta: Record<string, string>;
  page: Row[];
  beneath: Row[];
  /** Titles of the stories that use it, sorted. */
  usedIn: string[];
  /** Stories it was gathered from without linking them (`seen_in: A, B`). */
  seenIn: string[];
  index: number;
}

export type InstanceState = "linked" | "overridden" | "detached" | "missing" | "own";
export interface Resolved {
  rows: { page: Row[]; beneath: Row[] };
  state: InstanceState;
  /** Overridden field names, lower case. */
  overridden: Set<string>;
  original?: LibraryItem;
}

const lc = (s: string) => s.trim().toLowerCase();
const libDir = (layout: Layout) => {
  const dir = resolvePath(layout, "library", {});
  return dir.endsWith("/") ? dir : `${dir}/`;
};
export const libraryPath = (layout: Layout, kind: LibraryKind) => `${libDir(layout)}${kind}.md`;
export const refOf = (item: Pick<LibraryItem, "kind" | "title">) => `Library/${item.kind}#${item.title}`;
const DIALOGUE_NOTE = "From the library: ";

/** Kind and title from `Library/Characters#Name` (a `.md` suffix or another folder name is fine). */
export function parseRef(ref: string): { kind: string; title: string } | null {
  const hash = ref.indexOf("#");
  if (hash < 0) return null;
  const kind = ref.slice(0, hash).split("/").pop()?.replace(/\.md$/i, "") ?? "";
  return { kind: lc(kind), title: lc(ref.slice(hash + 1)) };
}

function findOriginal(ref: string | undefined, lib: LibraryItem[]): LibraryItem | undefined {
  const r = ref ? parseRef(ref) : null;
  return r ? lib.find((i) => lc(i.kind) === r.kind && lc(i.title) === r.title) : undefined;
}

function bodyOf(text: string): string {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text);
  return m ? text.slice(m[0].length) : text;
}

async function readIf(fs: VaultFs, path: string): Promise<string | null> {
  return (await fs.exists(path)) ? fs.read(path) : null;
}

/** Every library item, without usage. */
export async function readLibrary(fs: VaultFs, layout: Layout): Promise<LibraryItem[]> {
  const out: LibraryItem[] = [];
  for (const kind of LIBRARY_KINDS) {
    const text = await readIf(fs, libraryPath(layout, kind));
    if (text === null) continue;
    parseSections(bodyOf(text)).sections.forEach((s, index) =>
      out.push({ kind, title: s.title, text: s.rest, meta: s.meta, page: s.page, beneath: s.beneath, usedIn: [], seenIn: (s.meta.seen_in ?? "").split(",").map((t) => t.trim()).filter(Boolean), index }),
    );
  }
  return out;
}

/** Every library item, with the stories that use it. */
export async function loadLibrary(fs: VaultFs, layout: Layout, stories: Story[]): Promise<LibraryItem[]> {
  const lib = await readLibrary(fs, layout);
  const users = new Map<LibraryItem, Set<string>>(lib.map((i) => [i, new Set()]));
  for (const story of stories) {
    for (const kind of ["characters", "scenes", "plotlines"] as const) {
      const text = await readIf(fs, resolvePath(layout, kind, { story: story.key }));
      if (text === null) continue;
      for (const s of parseSections(bodyOf(text)).sections) {
        const original = findOriginal(s.meta.instance_of, lib);
        if (original) users.get(original)?.add(story.title);
      }
    }
    const notes = await readIf(fs, resolvePath(layout, "notes", { story: story.key }));
    for (const m of notes?.matchAll(/^- \*\*From the library: (.+?)\*\*/gm) ?? []) {
      const item = lib.find((i) => (i.kind === "Dialogue" || i.kind === "Themes & symbols") && lc(i.title) === lc(m[1]));
      if (item) users.get(item)?.add(story.title);
    }
  }
  return lib.map((i) => ({ ...i, usedIn: [...(users.get(i) ?? [])].sort((a, b) => a.localeCompare(b)) }));
}

/** Library rows win, except fields the story overrides; fields the library doesn't have stay the story's own. */
function merge(libRows: Row[], own: Row[], overridden: Set<string>): Row[] {
  const mine = (f: string) => own.find((r) => lc(r.field) === lc(f));
  const fromLib = libRows.map((r) => (overridden.has(lc(r.field)) ? (mine(r.field) ?? r) : r));
  return [...fromLib, ...own.filter((r) => !libRows.some((l) => lc(l.field) === lc(r.field)))];
}

export function resolveInstance(c: Character, lib: LibraryItem[]): Resolved {
  const overridden = new Set(c.overrides.map(lc));
  const own = { page: c.page, beneath: c.beneath };
  if (!c.instanceOf) return { rows: own, state: "own", overridden };
  const original = findOriginal(c.instanceOf, lib);
  if (!original) return { rows: own, state: "missing", overridden };
  if (c.detached) return { rows: own, state: "detached", overridden, original };
  return {
    rows: { page: merge(original.page, c.page, overridden), beneath: merge(original.beneath, c.beneath, overridden) },
    state: overridden.size ? "overridden" : "linked",
    overridden,
    original,
  };
}

const writeCharacter = (fs: VaultFs, layout: Layout, story: Story, c: Character) => saveSection(fs, layout, story, "characters", c.index, renderCharacter(c));

function setField(rows: Row[], field: string, value: string): Row[] {
  const i = rows.findIndex((r) => lc(r.field) === lc(field));
  return i >= 0 ? rows.map((r, j) => (j === i ? { ...r, value } : r)) : [...rows, { field, value }];
}

/** This story keeps its own value for `field` (the current one unless `value` is given). */
export async function overrideField(fs: VaultFs, layout: Layout, story: Story, c: Character, lib: LibraryItem[], field: string, value?: string): Promise<void> {
  const r = resolveInstance(c, lib);
  const inBeneath = r.rows.beneath.some((x) => lc(x.field) === lc(field)) && !r.rows.page.some((x) => lc(x.field) === lc(field));
  const now = value ?? [...r.rows.page, ...r.rows.beneath].find((x) => lc(x.field) === lc(field))?.value ?? "";
  const overrides = c.overrides.some((f) => lc(f) === lc(field)) ? c.overrides : [...c.overrides, field];
  await writeCharacter(fs, layout, story, { ...c, overrides, ...(inBeneath ? { beneath: setField(c.beneath, field, now) } : { page: setField(c.page, field, now) }) });
}

/** The library's value for `field` applies again. */
export async function clearOverride(fs: VaultFs, layout: Layout, story: Story, c: Character, lib: LibraryItem[], field: string): Promise<void> {
  const original = findOriginal(c.instanceOf, lib);
  const libValue = (rows: Row[]) => rows.find((x) => lc(x.field) === lc(field))?.value;
  const tidy = (own: Row[], from: Row[]) => (libValue(from) === undefined ? own : setField(own, field, libValue(from) ?? ""));
  await writeCharacter(fs, layout, story, {
    ...c,
    overrides: c.overrides.filter((f) => lc(f) !== lc(field)),
    page: original ? tidy(c.page, original.page) : c.page,
    beneath: original ? tidy(c.beneath, original.beneath) : c.beneath,
  });
}

/** Freezes the character as it reads now, stops following the library, and pins the reason to the project notes. */
export async function detach(fs: VaultFs, layout: Layout, story: Story, c: Character, lib: LibraryItem[], reason: string): Promise<void> {
  const r = resolveInstance(c, lib);
  await writeCharacter(fs, layout, story, { ...c, page: r.rows.page, beneath: r.rows.beneath, overrides: [], detached: true, detachNote: reason.trim() });
  await addNote(fs, layout, story, { where: `Detached: ${c.title}`, text: reason });
}

const row = (rows: Row[], field: string) => rows.find((r) => lc(r.field) === lc(field))?.value ?? "";

/** Adds a linked copy of `item` to a story: characters, scenes and plot devices as sections, a line of dialogue or a theme as a project note. */
export async function pullIntoStory(fs: VaultFs, layout: Layout, item: LibraryItem, story: Story): Promise<void> {
  const ref = refOf(item);
  switch (item.kind) {
    case "Characters":
      return saveSection(fs, layout, story, "characters", null, renderCharacter({ title: item.title, role: item.meta.role ?? "", text: "", page: item.page, beneath: item.beneath, instanceOf: ref, overrides: [], detached: false, meta: {} }));
    case "Scenes":
      return saveSection(fs, layout, story, "scenes", null, renderScene({ title: item.title, slug: item.meta.slug ?? "", act: "", what: row(item.page, "What happens") || item.text, detail: row(item.page, "Background detail"), beneath: row(item.beneath, "Beneath"), meta: { instance_of: ref } }));
    case "Plot devices":
      return saveSection(fs, layout, story, "plotlines", null, renderPlotline({ title: item.title, text: item.text, beats: [], meta: { instance_of: ref } }));
    case "Dialogue":
    case "Themes & symbols":
      return addNote(fs, layout, story, { where: `${DIALOGUE_NOTE}${item.title}`, text: item.text || item.title });
  }
}

/** Points every story's link to `item` at its new title, changing only the `instance_of` lines; returns how many changed. */
export async function renameLibraryRefs(fs: VaultFs, layout: Layout, stories: Story[], item: Pick<LibraryItem, "kind" | "title">, newTitle: string): Promise<number> {
  const to = refOf({ kind: item.kind, title: newTitle.trim() });
  let n = 0;
  for (const story of stories) {
    for (const kind of ["characters", "scenes", "plotlines"] as const) {
      const path = resolvePath(layout, kind, { story: story.key });
      const text = await readIf(fs, path);
      if (text === null) continue;
      let changed = 0;
      const out = text.replace(/^(- instance_of:[ \t]*)(.*?)([ \t]*)(\r?)$/gm, (line, lead: string, ref: string, space: string, cr: string) => {
        const r = parseRef(ref);
        if (!r || r.kind !== lc(item.kind) || r.title !== lc(item.title)) return line;
        changed++;
        return `${lead}${to}${space}${cr}`;
      });
      if (changed) await fs.write(path, out);
      n += changed;
    }
  }
  return n;
}

/** Writes one library item; `index` null adds it, creating the kind's file on first use. */
export async function saveLibraryItem(fs: VaultFs, layout: Layout, kind: LibraryKind, index: number | null, section: string): Promise<void> {
  const path = libraryPath(layout, kind);
  const text = await readIf(fs, path);
  if (text === null) {
    await fs.write(path, stringifyNote({ skaldleaf: "library", kind }, `\n${section}`), { createNew: true });
    return;
  }
  const body = bodyOf(text);
  const head = text.slice(0, text.length - body.length);
  await fs.write(path, head + (index === null ? appendSection(body, section) : replaceSection(body, index, section)));
}
