import { parseDocument, stringify } from "yaml";

export interface ParsedNote {
  data: Record<string, unknown>;
  body: string;
  hasFrontmatter: boolean;
  error?: string;
}

// lineWidth 0: never fold long values (loglines) across lines.
const YAML_OPTS = { lineWidth: 0 } as const;
const FENCE = /^---\r?\n([\s\S]*?)\r?\n?---(?:\r?\n|$)/;

function split(text: string): { yamlText: string; body: string } | null {
  const m = FENCE.exec(text);
  return m ? { yamlText: m[1], body: text.slice(m[0].length) } : null;
}

export function parseNote(text: string): ParsedNote {
  const parts = split(text);
  if (!parts) return { data: {}, body: text, hasFrontmatter: false };
  const doc = parseDocument(parts.yamlText);
  if (doc.errors.length) return { data: {}, body: parts.body, hasFrontmatter: true, error: doc.errors[0].message };
  const data = doc.toJS();
  const isMap = data !== null && typeof data === "object" && !Array.isArray(data);
  return { data: isMap ? (data as Record<string, unknown>) : {}, body: parts.body, hasFrontmatter: true };
}

/** Sets keys in a note's frontmatter, keeping every other key, comment, and the body as they were. */
export function updateFrontmatter(text: string, patch: Record<string, unknown>): string {
  const parts = split(text);
  if (!parts) return stringifyNote(patch, text);
  const doc = parseDocument(parts.yamlText);
  if (doc.errors.length) throw new Error(`Can't update a note with invalid frontmatter: ${doc.errors[0].message}`);
  for (const [k, v] of Object.entries(patch)) doc.set(k, v);
  return `---\n${doc.toString(YAML_OPTS)}---\n${parts.body}`;
}

export function stringifyNote(data: Record<string, unknown>, body: string): string {
  return `---\n${stringify(data, YAML_OPTS)}---\n${body}`;
}
