#!/usr/bin/env node
// Build a private term list from a Markdown vault, for scripts/privacy-scan.mjs.
// The list is written OUTSIDE the repository (default ~/.config/skaldleaf/private-terms.txt)
// and must never be committed. Zero dependencies.
//
//   node scripts/build-private-terms.mjs --vault <dir>
//        [--deep-tag <tag>]...   notes with this frontmatter tag are mined in full (proper nouns, coined words)
//        [--deep <relpath>]...   files or folders mined in full (e.g. a profile note, a people folder)
//        [--exclude <relpath>]...folders skipped entirely (e.g. web clippings)
//        [--common-corpus <relpath>]... folders of PUBLIC text (e.g. saved web clips); any word found in 3+
//                                files there counts as ordinary vocabulary, not a private term
//        [--extra <file>]...     hand-written term files merged in
//        [--out <file>]
//
// What goes in:
//   - every note title that is distinctive (has an uncommon word, or is 4+ words long)
//   - uncommon words from every title
//   - top-level folder names
//   - for deep notes: capitalized names, runs of capitalized words, wikilink targets, coined words
// "Uncommon" means not a lowercase entry of the system dictionary (/usr/share/dict/words),
// allowing for simple inflections. Terms in ~/.config/skaldleaf/allow-terms.txt are dropped.

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, basename, dirname, sep } from "node:path";
import { tokens } from "./privacy-lib.mjs";

const CONFIG_DIR = process.env.SKALDLEAF_PRIVACY_DIR || join(homedir(), ".config", "skaldleaf");

// ------------------------------------------------------------------ args
const opt = { vault: null, deepTag: [], deep: [], exclude: [], extra: [], corpus: [], out: join(CONFIG_DIR, "private-terms.txt") };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i], v = argv[i + 1];
  if (a === "--vault") { opt.vault = v; i++; }
  else if (a === "--deep-tag") { opt.deepTag.push(v.toLowerCase()); i++; }
  else if (a === "--deep") { opt.deep.push(v); i++; }
  else if (a === "--exclude") { opt.exclude.push(v); i++; }
  else if (a === "--extra") { opt.extra.push(v); i++; }
  else if (a === "--common-corpus") { opt.corpus.push(v); i++; }
  else if (a === "--out") { opt.out = v; i++; }
  else { console.error(`unknown argument: ${a}`); process.exit(2); }
}
if (!opt.vault) { console.error("usage: build-private-terms.mjs --vault <dir> [--deep-tag t] [--deep path] [--exclude path] [--extra file] [--out file]"); process.exit(2); }

// ------------------------------------------------------------------ vocabulary
const COMMON = new Set();
if (existsSync("/usr/share/dict/words"))
  for (const w of readFileSync("/usr/share/dict/words", "utf8").split("\n")) if (/^[a-z]/.test(w)) COMMON.add(w);
function corpusVocabulary(dirs) {
  const df = new Map();
  const walkC = (dir) => { for (const n of readdirSync(dir)) { const f = join(dir, n); const st = statSync(f);
    if (st.isDirectory()) walkC(f); else if (/\.(md|txt|html?)$/i.test(n)) for (const w of new Set(tokens(readFileSync(f, "utf8")))) df.set(w, (df.get(w) || 0) + 1); } };
  for (const d of dirs) walkC(d);
  let added = 0; for (const [w, c] of df) if (c >= 3 && !COMMON.has(w)) { COMMON.add(w); added++; }
  return added;
}
const STOP = new Set("a an and the of in on at to for from with by or as is it its this that these those my your our his her their be was were are not no yes into over under than then".split(" "));
// Words a story-tool codebase legitimately uses. Single words only; phrases are still checked.
const BUILTIN_ALLOW = new Set(("skaldleaf fountain obsidian markdown screenplay screenplays screenwriting worldbuilding " +
  "tauri react typescript javascript github vite node npm json yaml html css svg rust macos osx " +
  "logline loglines synopsis treatment storyboard beat beats outline manuscript novella novel " +
  "protagonist antagonist subplot montage voiceover setup payoff inciting midpoint climax denouement " +
  "netflix hollywood sundance tribeca blacklist coverage wga wgaw nicholl austin imdb amazon youtube " +
  "google apple microsoft openai anthropic claude chatgpt " +
  "frontmatter codebase plaintext crypto repo repos api apis async config localhost metadata timestamp workflow workflows " +
  "frontend backend sidebar subnav navbar tooltip dropdown onboarding webview hotkey keybinding wikilink wikilinks " +
  "hmac sha256 utf8 regex stdin stdout stderr boolean lockfile monorepo sqlite cargo serde tokio eslint prettier vitest " +
  "codemirror prosemirror tiptap zustand playwright changelog readme dotfiles baseline " +
  "backstory bible logline treatment nbsp timeline timelines agentic toolchain whitespace standalone").split(" "));
// Craft phrases the product itself uses.
const BUILTIN_ALLOW_PHRASES = new Set(["act one", "act two", "act three", "story bible", "inciting incident", "first draft",
  "scene card", "scene cards", "beat sheet", "title page", "query letter", "pitch deck", "writers room", "table read"]);

function isCommon(w) {
  if (COMMON.has(w) || STOP.has(w) || BUILTIN_ALLOW.has(w)) return true;
  const stems = [w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ies$/, "y"), w.replace(/ied$/, "y"), w.replace(/ed$/, ""), w.replace(/d$/, ""),
    w.replace(/ing$/, ""), w.replace(/ing$/, "e"), w.replace(/ly$/, ""), w.replace(/er$/, ""), w.replace(/ers$/, ""),
    w.replace(/est$/, ""), w.replace(/ness$/, ""), w.replace(/ment$/, ""), w.replace(/ful$/, ""), w.replace(/([a-z])\1(ed|ing|er)$/, "$1")];
  return stems.some((s) => s !== w && s.length >= 3 && COMMON.has(s));
}
const distinctiveWord = (w) => w.length >= 4 && !/^\d+$/.test(w) && !isCommon(w);

// ------------------------------------------------------------------ collect
const terms = new Set();
const why = { title: 0, word: 0, folder: 0, deep: 0, extra: 0 };
function addPhrase(text, kind) {
  const t = tokens(text);
  if (!t.length) return;
  const meaningful = t.filter((w) => !STOP.has(w) && !/^\d+$/.test(w));
  const ok = t.some(distinctiveWord) || meaningful.length >= 4 || (kind === "deep" && meaningful.length >= 2);
  if (!ok) return;
  if (t.length === 1 && !distinctiveWord(t[0])) return;
  const phrase = t.join(" ");
  if (BUILTIN_ALLOW_PHRASES.has(phrase)) return;
  if (!terms.has(phrase)) { terms.add(phrase); why[kind]++; }
}
function addWords(text, kind) {
  for (const w of tokens(text)) if (distinctiveWord(w) && !terms.has(w)) { terms.add(w); why[kind]++; }
}

function frontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return { fm: "", body: src };
  return { fm: m[1], body: src.slice(m[0].length) };
}
function tagsOf(fm) {
  const inline = fm.match(/^tags:\s*\[(.*?)\]/m);
  if (inline) return inline[1].split(",").map((x) => x.trim().replace(/^["']|["']$/g, "").toLowerCase());
  const block = fm.match(/^tags:\s*\n((?:\s*-\s*.*\n?)+)/m);
  if (block) return block[1].split("\n").map((x) => x.trim().replace(/^-\s*/, "").replace(/^["']|["']$/g, "").toLowerCase()).filter(Boolean);
  return [];
}
function mineDeep(body) {
  // drop headings (often generic section names), code, and URLs
  const text = body.replace(/^#+ .*$/gm, " ").replace(/```[\s\S]*?```/g, " ").replace(/https?:\/\/\S+/g, " ");
  for (const m of text.matchAll(/\[\[([^\]|#]+)/g)) addPhrase(m[1], "deep");
  // runs of Capitalized words (allowing small joiners): names, places, titles
  for (const m of text.matchAll(/\b[A-Z][\w'’-]*(?:\s+(?:of|the|and|de|la|von|van|[A-Z][\w'’-]*))*\s+[A-Z][\w'’-]*/g)) addPhrase(m[0], "deep");
  // single capitalized words not in the lowercase dictionary (proper nouns)
  for (const m of text.matchAll(/\b[A-Z][a-z][\w'’]{2,}\b/g)) { const w = tokens(m[0]).join(""); if (distinctiveWord(w)) { if (!terms.has(w)) { terms.add(w); why.deep++; } } }
  // coined lowercase words
  addWords(text, "deep");
}

const vault = opt.vault.replace(/\/$/, "");
const corpusAdded = corpusVocabulary(opt.corpus.map((c) => join(vault, c)));
const excluded = (rel) => opt.exclude.some((e) => rel === e || rel.startsWith(e.replace(/\/$/, "") + "/"));
const isDeepPath = (rel) => opt.deep.some((d) => rel === d || rel.startsWith(d.replace(/\/$/, "") + "/"));

for (const name of readdirSync(vault)) {
  if (name.startsWith(".")) continue;
  if (statSync(join(vault, name)).isDirectory() && /[_\s-]/.test(name)) { const p = tokens(name).join(" "); if (p.length >= 4 && !terms.has(p)) { terms.add(p); why.folder++; } }
}

let notes = 0, deepNotes = 0;
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const full = join(dir, name), rel = relative(vault, full).split(sep).join("/");
    if (excluded(rel)) continue;
    const st = statSync(full);
    if (st.isDirectory()) { walk(full); continue; }
    if (!name.endsWith(".md")) continue;
    notes++;
    const title = basename(name, ".md");
    if (isDeepPath(rel)) { // profile/people notes: keep the full title and each name word, even if common
      const tt = tokens(title); const ph = tt.join(" ");
      if (ph.length >= 4 && !terms.has(ph)) { terms.add(ph); why.deep++; }
      for (const w of tt) if (w.length >= 4 && !STOP.has(w) && !BUILTIN_ALLOW.has(w) && !terms.has(w)) { terms.add(w); why.deep++; }
    }
    addPhrase(title, "title");
    addWords(title, "word");
    const src = readFileSync(full, "utf8");
    const { fm, body } = frontmatter(src);
    const t = fm.match(/^title:\s*["']?(.+?)["']?\s*$/m);
    if (t) { addPhrase(t[1], "title"); addWords(t[1], "word"); }
    const deep = isDeepPath(rel) || tagsOf(fm).some((x) => opt.deepTag.includes(x));
    if (deep) { deepNotes++; mineDeep(body); }
  }
})(vault);

for (const f of opt.extra) for (const l of readFileSync(f, "utf8").split("\n")) {
  const s = l.trim(); if (!s || s.startsWith("#")) continue;
  const p = tokens(s).join(" "); if (p && !terms.has(p)) { terms.add(p); why.extra++; }
}

mkdirSync(dirname(opt.out), { recursive: true });
writeFileSync(opt.out,
  "# Skaldleaf private term list. NEVER commit this file. Built " + new Date().toISOString().slice(0, 10) + "\n" +
  "# Edit freely; put false positives in allow-terms.txt (same folder) so rebuilds keep them out.\n" +
  [...terms].sort().join("\n") + "\n", { mode: 0o600 });
console.log(`common vocabulary from corpus: +${corpusAdded} words`);
console.log(`${terms.size} terms from ${notes} notes (${deepNotes} mined in full) -> ${opt.out}`);
console.log(`  titles ${why.title}, title words ${why.word}, folders ${why.folder}, deep ${why.deep}, extra ${why.extra}`);
