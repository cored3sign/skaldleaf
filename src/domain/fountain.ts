// A Fountain (https://fountain.io) reader for the live page: enough of the format to lay out a screenplay.
export type FountainKind = "slug" | "act" | "chr" | "par" | "dlg" | "trn" | "ctr";
export interface FountainEl {
  t: FountainKind;
  s: string;
  /** Scene number from 0; -1 before the first scene heading. */
  scene: number;
  /** Source line, from 0. */
  line: number;
}

const HEADING = /^(?:INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i;
const FORCED_HEADING = /^\.(?!\.)\s*(.+)$/;
const TRANSITION = /^[A-Z0-9 .'\-]+TO:$/;
const CHARACTER = /^(?=[^a-z]*[A-Z])[A-Z0-9 ._'\-]+(?:\s*\([^)]*\))*\s*\^?$/;
const blankOut = (m: string) => m.replace(/[^\n]/g, "");

/** Turns Fountain text into page elements. Title page, notes, boneyard, sections and synopses are left out. */
export function parseFountain(raw: string): FountainEl[] {
  const src = raw.replace(/\r\n?/g, "\n").replace(/\/\*[\s\S]*?\*\//g, blankOut).replace(/\[\[[\s\S]*?\]\]/g, blankOut);
  const lines = src.split("\n");
  const out: FountainEl[] = [];
  let scene = -1;
  let i = 0;
  if (/^[A-Za-z][A-Za-z ]*:/.test(lines[0] ?? "")) while (i < lines.length && lines[i].trim() !== "") i++;

  const hidden = (l: string) => /^\s*(#|=(?!=)|===)/.test(l);
  const blank = (k: number) => k < 0 || k >= lines.length || lines[k].trim() === "" || hidden(lines[k]);

  for (; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t || hidden(line)) continue;
    const push = (kind: FountainKind, s: string, at = i) => out.push({ t: kind, s: s.trim(), scene, line: at });

    const forced = FORCED_HEADING.exec(t);
    if (HEADING.test(t) || forced) {
      scene++;
      push("slug", (forced ? forced[1] : t).toUpperCase());
      continue;
    }
    if (/^>.*<$/.test(t)) {
      push("ctr", t.slice(1, -1));
      continue;
    }
    if (t.startsWith(">")) {
      push("trn", t.slice(1));
      continue;
    }
    if (TRANSITION.test(t) && blank(i - 1) && blank(i + 1)) {
      push("trn", t);
      continue;
    }
    const isChar = t.startsWith("@") || (CHARACTER.test(t) && !t.startsWith("!"));
    if (isChar && blank(i - 1) && !blank(i + 1)) {
      push("chr", t.replace(/^@/, "").replace(/\s*\^$/, ""));
      for (i++; i < lines.length && !blank(i); i++) {
        const d = lines[i].trim();
        push(/^\(.*\)$/.test(d) ? "par" : "dlg", d);
      }
      continue;
    }
    push("act", t.replace(/^!/, ""));
  }
  return out;
}

const WIDTH: Record<FountainKind, number> = { slug: 61, act: 61, chr: 38, par: 26, dlg: 35, trn: 61, ctr: 61 };
const SPACE_BEFORE: Record<FountainKind, number> = { slug: 1, act: 1, chr: 1, par: 0, dlg: 0, trn: 1, ctr: 1 };

/** Estimated pages: each element's wrapped lines plus the blank lines between them, at 56 lines a page. */
export function pageCount(src: string): number {
  return pageCountOf(parseFountain(src));
}

/** Pages for elements already parsed, so a caller holding them doesn't parse the draft again. */
export function pageCountOf(els: readonly FountainEl[]): number {
  return els.reduce((n, e) => n + SPACE_BEFORE[e.t] + Math.max(1, Math.ceil(e.s.length / WIDTH[e.t])), 0) / 56;
}
