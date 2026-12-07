import { isMap, isScalar, parseDocument, stringify } from "yaml";

export interface ParsedNote {
  data: Record<string, unknown>;
  body: string;
  hasFrontmatter: boolean;
  error?: string;
}

// lineWidth 0: never fold long values (loglines) across lines.
const YAML_OPTS = { lineWidth: 0 } as const;
// The closing fence must be a line of its own; a value ending in "---" doesn't close the block.
const FENCE = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;
const OPEN = /^---[ \t]*\r?\n/;

interface Parts {
  yamlText: string;
  /** Offset of the YAML text in the note. */
  start: number;
  /** True when there's no line at all between the fences. */
  empty: boolean;
  body: string;
  eol: string;
}

function split(text: string): Parts | null {
  const m = FENCE.exec(text);
  if (!m) return null;
  const open = OPEN.exec(text)![0];
  return { yamlText: m[1] ?? "", start: open.length, empty: m[1] === undefined, body: text.slice(m[0].length), eol: open.endsWith("\r\n") ? "\r\n" : "\n" };
}

export function parseNote(text: string): ParsedNote {
  const parts = split(text);
  if (!parts) return { data: {}, body: text, hasFrontmatter: false };
  const doc = parseDocument(parts.yamlText);
  if (doc.errors.length) return { data: {}, body: parts.body, hasFrontmatter: true, error: doc.errors[0].message };
  const data = doc.toJS();
  const isObj = data !== null && typeof data === "object" && !Array.isArray(data);
  return { data: isObj ? (data as Record<string, unknown>) : {}, body: parts.body, hasFrontmatter: true };
}

/** The YAML for `key: value`, minus the key, e.g. `"Who: me"` or a `|-` block. */
function valueSource(key: string, value: unknown, eol: string): string {
  const line = stringify({ [key]: value }, YAML_OPTS).replace(/\n$/, "");
  return line.slice(line.indexOf(":") + 1).replace(/^ /, "").replace(/\n/g, eol);
}

/** Replaces only the edited values' source text, so every other line stays byte-for-byte. */
function splice(parts: Parts, patch: Record<string, unknown>): string | null {
  let yaml = parts.yamlText;
  for (const [key, value] of Object.entries(patch)) {
    const doc = parseDocument(yaml);
    if (doc.errors.length) return null;
    if (yaml.trim() && !isMap(doc.contents)) return null;
    const pair = isMap(doc.contents) ? doc.contents.items.find((p) => isScalar(p.key) && p.key.value === key) : undefined;
    const src = valueSource(key, value, parts.eol);
    if (!pair) {
      // A block value (a nested map) starts on the next line; no trailing space after the colon.
      const line = /^\r?\n/.test(src) ? `${key}:${src}` : `${key}: ${src}`;
      yaml = yaml ? `${yaml}${parts.eol}${line}` : line;
      continue;
    }
    const range = (pair.value as { range?: [number, number, number] } | null)?.range;
    if (!range) return null;
    const [from, to] = range;
    const pad = from === to && yaml[from - 1] === ":" ? " " : "";
    yaml = yaml.slice(0, from) + pad + src + yaml.slice(to);
  }
  return yaml;
}

/** Drops top-level keys (and their indented lines) from a note's frontmatter; everything else stays byte for byte. */
function removeKeys(text: string, keys: string[]): string {
  const parts = split(text);
  if (!parts || keys.length === 0) return text;
  const lines = parts.yamlText.split(parts.eol);
  const kept: string[] = [];
  let dropping = false;
  for (const line of lines) {
    const top = /^([^\s#][^:]*):/.exec(line);
    if (top) dropping = keys.includes(top[1].trim());
    else if (!/^\s/.test(line) && line.trim()) dropping = false;
    if (!dropping) kept.push(line);
  }
  const yaml = kept.join(parts.eol);
  const tail = text.slice(parts.start + parts.yamlText.length);
  return yaml ? text.slice(0, parts.start) + yaml + tail : text.slice(0, parts.start) + tail.replace(/^\r?\n/, "");
}

/**
 * Sets keys in a note's frontmatter, keeping every other key, comment, line ending, and the body as they were.
 * A key set to `undefined` is removed.
 */
export function updateFrontmatter(text: string, patch: Record<string, unknown>): string {
  const gone = Object.keys(patch).filter((k) => patch[k] === undefined);
  if (gone.length) {
    text = removeKeys(text, gone);
    patch = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) return text;
  }
  const parts = split(text);
  if (!parts) return stringifyNote(patch, text);
  const check = parseDocument(parts.yamlText);
  if (check.errors.length) throw new Error(`Can't update a note with invalid frontmatter: ${check.errors[0].message}`);

  const yaml = splice(parts, patch);
  if (yaml !== null) {
    const head = text.slice(0, parts.start);
    const tail = text.slice(parts.start + parts.yamlText.length);
    const out = parts.empty ? `${head}${yaml}${parts.eol}${tail}` : `${head}${yaml}${tail}`;
    const back = parseNote(out);
    const before = parseNote(text).data;
    const ok = !back.error && back.body === parts.body && Object.entries({ ...before, ...patch }).every(([k, v]) => JSON.stringify(back.data[k]) === JSON.stringify(v));
    if (ok) return out;
  }
  // Fallback: rewrite the block through the YAML library (keeps keys and comments, may reformat).
  for (const [k, v] of Object.entries(patch)) check.set(k, v);
  return `---${parts.eol}${check.toString(YAML_OPTS).replace(/\n/g, parts.eol)}---${parts.eol}${parts.body}`;
}

export function stringifyNote(data: Record<string, unknown>, body: string): string {
  return `---\n${stringify(data, YAML_OPTS)}---\n${body}`;
}
