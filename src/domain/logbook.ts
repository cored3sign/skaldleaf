// The logbook (docs/superpowers/specs/2026-12-06-momentum-design.md): one Markdown file, newest week first,
// one line per win. Skaldleaf only ever inserts its own lines; everything else in the file stays as written.

export interface LogEntry {
  date: string;
  story: string;
  text: string;
}

const ISO = /^(\d{4})-(\d\d)-(\d\d)$/;
const LINE = /^- (\d{4}-\d\d-\d\d) · (.+?) · (.+)$/;
const WEEK = /^## Week of (\d{4}-\d\d-\d\d)\s*$/;
const HEAD = "---\nskaldleaf: logbook\n---\n";

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** The Monday that starts the week of a YYYY-MM-DD date. */
export function weekOf(date: string): string {
  const m = ISO.exec(date);
  if (!m) return date;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return iso(d);
}

export const formatEntry = (e: LogEntry): string => `- ${e.date} · ${e.story} · ${e.text}`;

/** Every line Skaldleaf can read, in file order; anything else is skipped. */
export function parseLogbook(text: string): LogEntry[] {
  const out: LogEntry[] = [];
  for (const raw of text.split("\n")) {
    const m = LINE.exec(raw.replace(/\r$/, "").trimEnd());
    if (m) out.push({ date: m[1], story: m[2], text: m[3] });
  }
  return out;
}

function insert(lines: string[], e: LogEntry): void {
  const week = weekOf(e.date);
  const line = formatEntry(e);
  const weeks = lines.map((l) => WEEK.exec(l)?.[1] ?? null);
  const at = weeks.indexOf(week);
  if (at >= 0) {
    const pos = lines[at + 1] === "" ? at + 2 : at + 1;
    lines.splice(pos, 0, line);
    return;
  }
  const older = weeks.findIndex((w) => w !== null && w < week);
  if (older >= 0) {
    lines.splice(older, 0, `## Week of ${week}`, "", line, "");
    return;
  }
  const end = lines[lines.length - 1] === "" ? lines.length - 1 : lines.length;
  const block = [`## Week of ${week}`, "", line];
  if (end > 0 && lines[end - 1] !== "") block.unshift("");
  lines.splice(end, 0, ...block);
  if (lines[lines.length - 1] !== "") lines.push("");
}

/** The logbook with the entries added (newest first within each week); `null` starts a new file. */
export function appendToLogbook(text: string | null, entries: LogEntry[]): string {
  const source = text ?? HEAD;
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(eol);
  for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date))) insert(lines, e);
  return lines.join(eol);
}
