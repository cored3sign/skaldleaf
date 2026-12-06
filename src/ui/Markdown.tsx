// A small Markdown renderer that builds React elements only: text is never parsed as HTML.
// Covers what story notes use: headings, paragraphs, lists, quotes, tables, code, emphasis and [[links]].
import type { ReactNode } from "react";

const INLINE =
  /(\*AI-suggested:?\*:?|_AI-suggested:?_:?)|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])\*(?![\s*])(.+?)(?<![\s*])\*(?![\w*])|(?<![\w_])_(?![\s_])(.+?)(?<![\s_])_(?![\w_])/g;

export function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<span key={k} className="badge ai">AI-suggested</span>);
    else if (m[2]) out.push(<span key={k} className="wiki">{m[3] ?? m[2]}</span>);
    else if (m[4] ?? m[5]) out.push(<strong key={k}>{inline(m[4] ?? m[5], k)}</strong>);
    else if (m[6]) out.push(<code key={k}>{m[6]}</code>);
    else if (m[7]) out.push(<span key={k} className="wiki" title={m[8]}>{inline(m[7], k)}</span>);
    else out.push(<em key={k}>{inline(m[9] ?? m[10], k)}</em>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block =
  | { t: "h"; level: number; text: string }
  | { t: "p"; text: string }
  | { t: "quote"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "code"; text: string }
  | { t: "table"; rows: string[][] }
  | { t: "hr" };

const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const NUMBER = /^\s{0,3}\d+[.)]\s+(.*)$/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function blocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: "p", text: para.join(" ") });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (trimmed.startsWith("```")) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith("```"); i++) code.push(lines[i]);
      out.push({ t: "code", text: code.join("\n") });
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*$/.exec(trimmed);
    if (h) {
      flush();
      out.push({ t: "h", level: h[1].length, text: h[2] });
      continue;
    }
    if (/^([-*_])(\s*\1){2,}$/.test(trimmed)) {
      flush();
      out.push({ t: "hr" });
      continue;
    }
    if (trimmed.startsWith(">")) {
      flush();
      const q: string[] = [];
      for (; i < lines.length && lines[i].trim().startsWith(">"); i++) q.push(lines[i].trim().replace(/^>\s?/, ""));
      i--;
      out.push({ t: "quote", text: q.join(" ") });
      continue;
    }
    if (trimmed.startsWith("|")) {
      flush();
      const rows: string[][] = [];
      for (; i < lines.length && lines[i].trim().startsWith("|"); i++) if (!/^\|?[\s:|-]+\|?$/.test(lines[i].trim())) rows.push(cells(lines[i]));
      i--;
      out.push({ t: "table", rows });
      continue;
    }
    const kind = BULLET.test(line) ? "ul" : NUMBER.test(line) ? "ol" : null;
    if (kind) {
      flush();
      const re = kind === "ul" ? BULLET : NUMBER;
      const items: string[] = [];
      for (; i < lines.length; i++) {
        const m = re.exec(lines[i]);
        if (m) items.push(m[1]);
        else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
      }
      i--;
      out.push({ t: kind, items });
      continue;
    }
    para.push(trimmed);
  }
  flush();
  return out;
}

export function Markdown({ text, className = "md" }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {blocks(text).map((b, i) => {
        const k = `b${i}`;
        switch (b.t) {
          case "h":
            return b.level <= 3 ? <h3 key={k}>{inline(b.text, k)}</h3> : <h4 key={k}>{inline(b.text, k)}</h4>;
          case "p":
            return <p key={k}>{inline(b.text, k)}</p>;
          case "quote":
            return (
              <blockquote key={k}>
                <p>{inline(b.text, k)}</p>
              </blockquote>
            );
          case "ul":
          case "ol": {
            const items = b.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>);
            return b.t === "ul" ? <ul key={k}>{items}</ul> : <ol key={k}>{items}</ol>;
          }
          case "code":
            return (
              <pre key={k}>
                <code>{b.text}</code>
              </pre>
            );
          case "table": {
            const [head, ...rows] = b.rows;
            return (
              <table key={k}>
                <thead>
                  <tr>{head?.map((c, j) => <th key={j}>{inline(c, `${k}h${j}`)}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((r, j) => (
                    <tr key={j}>{r.map((c, x) => <td key={x}>{inline(c, `${k}r${j}c${x}`)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            );
          }
          case "hr":
            return <hr key={k} />;
        }
      })}
    </div>
  );
}
