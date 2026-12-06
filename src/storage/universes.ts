// Universes: canon (characters, places, events, rules) shared between stories, one note per universe.
// Each entry is a section with `- kind: …` and one `- in <Story>: <how it appears>` line per story.
import type { VaultFs } from "./fs";
import { parseNote, stringifyNote, updateFrontmatter } from "./frontmatter";
import { resolvePath, type Layout } from "./layout";
import { appendSection, parseSections, renderSection, replaceSection, type Row } from "./sections";

export const ENTRY_KINDS = ["character", "place", "event", "lore"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];
export const KIND_LABELS: Record<EntryKind, string> = { character: "Character", place: "Place", event: "Event", lore: "Lore or rule" };

export interface UniverseEntry {
  title: string;
  kind: EntryKind;
  lore: string;
  /** Story title → how the entry appears there. */
  appears: Record<string, string>;
  /** The kind as written, kept when it isn't one Skaldleaf knows (shown as lore). */
  rawKind?: string;
  /** Rows a writer added by hand, kept on save. */
  page?: Row[];
  beneath?: Row[];
  index: number;
}
export interface Universe {
  title: string;
  path: string;
  /** Text before the first entry. */
  about: string;
  stories: string[];
  entries: UniverseEntry[];
}

const isKind = (k: string): k is EntryKind => (ENTRY_KINDS as readonly string[]).includes(k);
const oneLine = (v: string) => v.replace(/\r?\n/g, " ").trim();

function parseUniverse(path: string, text: string): Universe | null {
  const note = parseNote(text);
  if (note.data.skaldleaf !== "universe") return null;
  const name = path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
  const { preamble, sections } = parseSections(note.body);
  const stories = Array.isArray(note.data.stories) ? note.data.stories.filter((s): s is string => typeof s === "string" && !!s.trim()) : [];
  return {
    title: typeof note.data.title === "string" && note.data.title.trim() ? note.data.title.trim() : name,
    path,
    about: preamble.trim(),
    stories,
    entries: sections.map((s, index) => {
      const kind = (s.meta.kind ?? "").trim().toLowerCase();
      const appears: Record<string, string> = {};
      for (const [k, v] of Object.entries(s.meta)) if (/^in\s/i.test(k)) appears[k.slice(3).trim()] = (v ?? "").trim();
      return { title: s.title, kind: isKind(kind) ? kind : "lore", rawKind: s.meta.kind?.trim() || undefined, lore: s.rest, appears, page: s.page, beneath: s.beneath, index };
    }),
  };
}

/** Every universe note in the layout's universe folder, by title. */
export async function loadUniverses(fs: VaultFs, layout: Layout): Promise<Universe[]> {
  const [before, after] = layout.universe.split("{universe}");
  const dir = before.slice(0, before.lastIndexOf("/") + 1);
  const out: Universe[] = [];
  for (const path of await fs.list(dir.replace(/\/$/, ""), ["md"])) {
    if (!path.startsWith(before) || !path.endsWith(after)) continue;
    const u = parseUniverse(path, await fs.read(path));
    if (u) out.push(u);
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

export function renderEntry(e: Omit<UniverseEntry, "index">): string {
  const raw = e.rawKind?.trim();
  const keep = raw && (isKind(raw.toLowerCase()) ? raw.toLowerCase() : "lore") === e.kind;
  const meta: Record<string, string> = { kind: keep ? raw : e.kind };
  for (const [story, how] of Object.entries(e.appears)) meta[`in ${oneLine(story).replace(/:/g, " ")}`] = oneLine(how) || "Linked";
  return renderSection({ title: oneLine(e.title) || "Untitled", meta, text: e.lore, page: e.page, beneath: e.beneath });
}

/** Writes an entry; `index` null adds it at the end. */
export async function saveEntry(fs: VaultFs, u: Universe, index: number | null, e: Omit<UniverseEntry, "index">): Promise<void> {
  const text = await fs.read(u.path);
  const body = parseNote(text).body;
  const head = text.slice(0, text.length - body.length);
  const section = renderEntry(e);
  await fs.write(u.path, head + (index === null ? appendSection(body, section) : replaceSection(body, index, section)));
}

export async function createUniverse(fs: VaultFs, layout: Layout, title: string, stories: string[]): Promise<Universe> {
  const name = oneLine(title);
  const path = resolvePath(layout, "universe", { universe: name });
  await fs.write(path, stringifyNote({ skaldleaf: "universe", title: name, stories }, "\n"), { createNew: true });
  return { title: name, path, about: "", stories, entries: [] };
}

/** Adds a story to the universe's list of stories. */
export async function linkStory(fs: VaultFs, u: Universe, storyTitle: string): Promise<void> {
  if (u.stories.includes(storyTitle)) return;
  const text = await fs.read(u.path);
  await fs.write(u.path, updateFrontmatter(text, { stories: [...u.stories, storyTitle] }));
}
