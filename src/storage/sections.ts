/**
 * Compact notes (design.md §6.3) hold one item per `##` section. A section may start with meta lines
 * (`- key: value`), hold `### On the page` / `### Beneath` layers of rows (`- **Field:** value`),
 * plus free text and plain list items. Edits splice one section and leave every other byte alone.
 */

export interface Row {
  field: string;
  value: string;
}

export interface Section {
  title: string;
  /** Offsets of the section (heading included) in the parsed body. */
  start: number;
  end: number;
  meta: Record<string, string>;
  page: Row[];
  beneath: Row[];
  /** Free text, with meta, layers, rows and top-level list items removed. */
  text: string;
  /** Top-level `- ` items that aren't meta. */
  list: string[];
  /** Everything but meta, layer headings and rows, in order: free text and list items together, so a save loses nothing. */
  rest: string;
}

export interface SectionInput {
  title: string;
  meta?: Record<string, string>;
  page?: Row[];
  beneath?: Row[];
  text?: string;
  list?: string[];
}

const HEADING = /^## (?!#)(.*?)\s*$/;
/** Only the keys Skaldleaf writes are meta; any other `- key: value` line is the writer's own list item. */
const META = /^- (role|instance_of|overrides|detached|detach_note|slug|act|kind|seen_in|in [^:*\n]+?):(?:\s(.*))?$/;
const LOOKS_META = /^- [a-z][^:*\n]*?:(?:\s.*)?$/;
/** `- **Field:** value`, or the common `- **Field**: value`. */
const ROW = /^- \*\*(.+?)(?::\*\*|\*\*:)\s?(.*)$/;
const LAYER = /^### (On the page|Beneath(?: the surface)?)\s*$/i;

interface Line {
  text: string;
  start: number;
}

function lines(body: string): Line[] {
  const out: Line[] = [];
  let pos = 0;
  while (pos < body.length) {
    const nl = body.indexOf("\n", pos);
    const end = nl < 0 ? body.length : nl + 1;
    out.push({ text: body.slice(pos, end).replace(/\r?\n$/, ""), start: pos });
    pos = end;
  }
  return out;
}

const eolOf = (body: string) => (body.includes("\r\n") ? "\r\n" : "\n");

export function parseSections(body: string): { preamble: string; sections: Section[] } {
  const all = lines(body);
  const starts: { index: number; title: string }[] = [];
  let fence: string | null = null;
  all.forEach((l, index) => {
    const marker = l.text.trimStart().match(/^(```|~~~)/)?.[1];
    if (marker) {
      fence = fence === null ? marker : fence === marker ? null : fence;
      return;
    }
    if (fence !== null) return;
    const m = l.text.match(HEADING);
    if (m) starts.push({ index, title: m[1] });
  });
  if (starts.length === 0) return { preamble: body, sections: [] };
  const sections = starts.map((s, i) => {
    const start = all[s.index].start;
    const next = starts[i + 1];
    const end = next ? all[next.index].start : body.length;
    const content = all.slice(s.index + 1, next ? next.index : all.length).map((l) => l.text);
    return { title: s.title, start, end, ...parseContent(content) };
  });
  return { preamble: body.slice(0, sections[0].start), sections };
}

function parseContent(content: string[]): Omit<Section, "title" | "start" | "end"> {
  const meta: Record<string, string> = {};
  const page: Row[] = [];
  const beneath: Row[] = [];
  const list: string[] = [];
  const text: string[] = [];
  const rest: string[] = [];
  let inMeta = true;
  let layer: Row[] | null = null;
  let fence = false;
  let lastList = false;
  for (const line of content) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (fence || /^\s*(```|~~~)/.test(line)) {
      inMeta = false;
      lastList = false;
      text.push(line);
      rest.push(line);
      continue;
    }
    if (!line.trim()) {
      if (!inMeta || text.length) text.push(line);
      if (!inMeta || rest.length) rest.push(line);
      continue;
    }
    const metaMatch = inMeta && !layer ? line.match(META) : null;
    if (metaMatch) {
      meta[metaMatch[1].trim()] = (metaMatch[2] ?? "").trim();
      continue;
    }
    // An unknown `- key: value` line at the top is the writer's own; meta may still follow it.
    if (!(inMeta && !layer && LOOKS_META.test(line))) inMeta = false;
    const layerMatch = line.match(LAYER);
    if (layerMatch) {
      layer = layerMatch[1].toLowerCase().startsWith("on") ? page : beneath;
      lastList = false;
      continue;
    }
    if (/^#{1,3} /.test(line)) layer = null;
    const row = layer ? line.match(ROW) : null;
    if (row && layer) {
      layer.push({ field: row[1].trim(), value: row[2].trim() });
      continue;
    }
    rest.push(line);
    if (!layer && /^- /.test(line)) {
      list.push(line.slice(2).trim());
      lastList = true;
      continue;
    }
    if (!layer && lastList && /^\s+\S/.test(line)) {
      list[list.length - 1] += `\n${line}`;
      continue;
    }
    lastList = false;
    text.push(line);
  }
  const tidy = (ls: string[]) => ls.join("\n").replace(/^\n+|\s+$/g, "");
  return { meta, page, beneath, list, text: tidy(text), rest: tidy(rest) };
}

const rowsText = (rows: Row[], eol: string) => rows.map((r) => `- **${r.field}:**${r.value ? ` ${r.value}` : ""}`).join(eol);

export function renderSection(s: SectionInput, eol = "\n"): string {
  const parts = [`## ${s.title}`];
  const meta = Object.entries(s.meta ?? {}).map(([k, v]) => `- ${k}: ${v}`);
  if (meta.length) parts.push(meta.join(eol));
  if (s.text?.trim()) parts.push(s.text.trim().replace(/\r?\n/g, eol));
  if (s.list?.length) parts.push(s.list.map((x) => `- ${x.replace(/\r?\n/g, eol)}`).join(eol));
  if (s.page?.length) parts.push(`### On the page${eol}${eol}${rowsText(s.page, eol)}`);
  if (s.beneath?.length) parts.push(`### Beneath${eol}${eol}${rowsText(s.beneath, eol)}`);
  return parts.join(eol + eol) + eol;
}

/** Replaces section `index` (heading included) with `next`, keeping a blank line before the following section. */
export function replaceSection(body: string, index: number, next: string): string {
  const { sections } = parseSections(body);
  const s = sections[index];
  if (!s) throw new Error(`No section ${index}`);
  const eol = eolOf(body);
  let text = next.endsWith(eol) ? next : next + eol;
  if (index < sections.length - 1 && !text.endsWith(eol + eol)) text += eol;
  return body.slice(0, s.start) + text + body.slice(s.end);
}

export function appendSection(body: string, next: string): string {
  if (!body.trim()) return next;
  const eol = eolOf(body);
  const base = body.endsWith(eol) ? body : body + eol;
  return base + (base.endsWith(eol + eol) ? "" : eol) + next;
}

export function removeSection(body: string, index: number): string {
  const s = parseSections(body).sections[index];
  if (!s) throw new Error(`No section ${index}`);
  return body.slice(0, s.start) + body.slice(s.end);
}

/** Moves section `from` to position `to`, carrying its text untouched; sections stay one blank line apart. */
export function moveSection(body: string, from: number, to: number): string {
  const { sections } = parseSections(body);
  if (!sections[from] || !sections[to]) throw new Error(`No section ${sections[from] ? to : from}`);
  if (from === to) return body;
  const eol = eolOf(body);
  const chunks = sections.map((s) => body.slice(s.start, s.end).replace(/(?:\r?\n)+$/, "") + eol);
  const [moved] = chunks.splice(from, 1);
  chunks.splice(to, 0, moved);
  const last = sections[sections.length - 1];
  return body.slice(0, sections[0].start) + chunks.join(eol) + body.slice(last.end).replace(/^(?:\r?\n)+/, "");
}
