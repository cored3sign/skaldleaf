#!/usr/bin/env node
// Skaldleaf privacy scan. Zero dependencies.
//
// Keeps private material (a developer's own stories, vault notes, names, emails,
// machine paths, secrets) out of this repository, its history, and its logs.
//
// Two layers of rules:
//   1. Generic rules (in this file): emails, home-directory paths, secrets, vault artifacts.
//   2. Private terms: a plaintext list kept OUTSIDE the repo (~/.config/skaldleaf/private-terms.txt).
//      CI never sees the list. It gets .privacy/digests.txt, a set of keyed hashes (HMAC-SHA256)
//      that can only be checked with a key held locally and as a GitHub Actions secret.
//
// See docs/privacy-guard.md.

import { execFileSync } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync, lstatSync, readlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { tokens, termKeys, MAX_N } from "./privacy-lib.mjs";

const CONFIG_DIR = process.env.SKALDLEAF_PRIVACY_DIR || join(homedir(), ".config", "skaldleaf");
const TERMS_FILE = join(CONFIG_DIR, "private-terms.txt");
const ALLOW_FILE = join(CONFIG_DIR, "allow-terms.txt");
const KEY_FILE = join(CONFIG_DIR, "scan.key");
const DIGESTS_FILE = ".privacy/digests.txt";
const SKIP_CONTENT = new Set([DIGESTS_FILE]);
// Generated dependency lockfiles list third-party package names only, so private-term
// matching is skipped there (owner-approved 2026-12-05). Generic rules still apply.
const SKIP_TERMS = /(^|\/)(Cargo\.lock|package-lock\.json)$/;
const DIGEST_HEX = 24;    // 96-bit truncated HMAC
const PAD_TO = 512;       // digests file is padded with random entries to a multiple of this
const CI = !!process.env.CI || process.argv.includes("--ci");

// ---------------------------------------------------------------- generic rules
// Patterns are written so their own source text never matches them.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const EMAIL_OK = [
  /@users\.noreply\.github\.com$/i,
  /^noreply@anthropic\.com$/i,
  /@example\.(com|org|net)$/i,
  /\.(example|invalid|test|localhost)$/i,
  /^[^@]*@\d+x\.(png|jpe?g|gif|webp|svg|ico|icns|pdf)$/i, // retina asset names like icon@2x.png
];
const RULES = [
  { id: "home-path", re: /(?:\/Users|\/home)\/(?!(?:you|me|example|runner|USER|username|name)\b)[A-Za-z0-9._-]+/g },
  { id: "home-path", re: /[A-Za-z]:\\\\?Users\\\\?(?!(?:you|example|USER|username|name)\b)[A-Za-z0-9._-]+/g },
  { id: "session-path", re: /\/private\/tmp\/claude-\d+/g },
  { id: "secret", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { id: "secret", re: /\bgh[pousr]_[A-Za-z0-9]{30,}/g },
  { id: "secret", re: /\bgithub_pat_[A-Za-z0-9_]{30,}/g },
  { id: "secret", re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { id: "secret", re: /\bsk-[A-Za-z0-9]{32,}/g },
  { id: "secret", re: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: "secret", re: /\bxox[abpr]-[A-Za-z0-9-]{10,}/g },
  { id: "secret", re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
];
const PATH_RULES = [
  { id: "vault-artifact", re: /(^|\/)\.obsidian\// },
  { id: "vault-artifact", re: /\.parquet$/i },
  { id: "vault-artifact", re: /(^|\/)(vault|my-vault|private)\// },
  { id: "secret-file", re: /(^|\/)\.env(\.(?!example$)[^/]*)?$/ },
  { id: "secret-file", re: /\.(pem|p12|key)$/i },
];

// ---------------------------------------------------------------- private terms
function readLines(file) {
  return readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}
function loadKey() {
  if (process.env.SKALDLEAF_SCAN_KEY) return process.env.SKALDLEAF_SCAN_KEY.trim();
  if (existsSync(KEY_FILE)) return readFileSync(KEY_FILE, "utf8").trim();
  return null;
}
const hmac = (key, s) => createHmac("sha256", key).update(s).digest("hex").slice(0, DIGEST_HEX);

function loadTermKeys() {
  const allow = new Set(existsSync(ALLOW_FILE) ? readLines(ALLOW_FILE).flatMap(termKeys) : []);
  const out = new Map(); // key -> original term (for local messages)
  for (const term of readLines(TERMS_FILE)) for (const k of termKeys(term)) if (!allow.has(k)) out.set(k, term);
  return out;
}

// Returns { mode, lookup(ngram) -> label|null, maxN }
function loadMatcher() {
  if (!CI && existsSync(TERMS_FILE)) {
    const map = loadTermKeys();
    let maxN = 1;
    for (const k of map.keys()) maxN = Math.max(maxN, k.split(" ").length);
    return { mode: "plaintext", maxN, lookup: (g) => (map.has(g) ? map.get(g) : null) };
  }
  const key = loadKey();
  if (key && existsSync(DIGESTS_FILE)) {
    const set = new Set(readLines(DIGESTS_FILE));
    return { mode: "digest", maxN: MAX_N, lookup: (g) => (set.has(hmac(key, g)) ? "(private term)" : null) };
  }
  return { mode: "none", maxN: 0, lookup: () => null };
}

// ---------------------------------------------------------------- scanning
const findings = [];
function report(where, rule, text) {
  findings.push({ where, rule, text: CI ? null : text });
}

function scanText(where, text, matcher) {
  if (text.includes("\u0000")) return; // binary
  if (SKIP_TERMS.test(where.replace(/[:@ ].*$/, ""))) matcher = { mode: "none" };
  const lines = text.split("\n");
  // generic rules, per line
  lines.forEach((line, i) => {
    for (const m of line.matchAll(EMAIL)) if (!EMAIL_OK.some((ok) => ok.test(m[0]))) report(`${where}:${i + 1}`, "email", m[0]);
    for (const r of RULES) for (const m of line.matchAll(r.re)) report(`${where}:${i + 1}`, r.id, m[0]);
  });
  // private terms, as a token stream so phrases wrapped across lines still match
  if (matcher.mode === "none") return;
  const toks = [], lineOf = [];
  lines.forEach((line, i) => { for (const t of tokens(line)) { toks.push(t); lineOf.push(i + 1); } });
  const seen = new Set();
  for (let i = 0; i < toks.length; i++) {
    let g = "";
    for (let n = 1; n <= matcher.maxN && i + n <= toks.length; n++) {
      g = n === 1 ? toks[i] : g + " " + toks[i + n - 1];
      const hit = matcher.lookup(g);
      if (hit) {
        const id = `${lineOf[i]}|${hit}`;
        if (!seen.has(id)) { seen.add(id); report(`${where}:${lineOf[i]}`, "private-term", hit); }
      }
    }
  }
}
function scanPath(where, path, matcher) {
  for (const r of PATH_RULES) if (r.re.test(path)) report(where, r.id, path);
  scanText(`${where} (path)`, path, matcher);
}

const git = (args, opts = {}) => execFileSync("git", args, { maxBuffer: 1 << 30, ...opts });
const gitStr = (args, opts) => git(args, opts).toString("utf8");

function readBlobs(shas) {
  // git cat-file --batch: "<sha> <type> <size>\n<content>\n" per object
  const out = new Map();
  if (!shas.length) return out;
  const buf = git(["cat-file", "--batch"], { input: shas.join("\n") + "\n" });
  let p = 0;
  while (p < buf.length) {
    const nl = buf.indexOf(10, p);
    const [sha, type, size] = buf.subarray(p, nl).toString().split(" ");
    if (type === "missing") { p = nl + 1; continue; }
    const n = Number(size);
    out.set(sha, buf.subarray(nl + 1, nl + 1 + n).toString("utf8"));
    p = nl + 1 + n + 1;
  }
  return out;
}

function checkIdentity(where, email) {
  if (!EMAIL_OK.some((ok) => ok.test(email))) report(where, "identity", email);
}

function scanCommits(commits, matcher) {
  const blobPaths = new Map(); // blob sha -> [where...]
  for (const c of commits) {
    const short = c.slice(0, 8);
    const [ae, ce] = gitStr(["log", "-1", "--format=%ae%n%ce", c]).trim().split("\n");
    checkIdentity(`commit ${short} author`, ae);
    checkIdentity(`commit ${short} committer`, ce);
    scanText(`commit ${short} message`, gitStr(["log", "-1", "--format=%B", c]), matcher);
    const entries = gitStr(["ls-tree", "-r", "-z", c]).split("\0").filter(Boolean);
    for (const e of entries) {
      const tab = e.indexOf("\t");
      const [, type, sha] = e.slice(0, tab).split(" ");
      const path = e.slice(tab + 1);
      if (type !== "blob") continue;
      const key = `${sha}\u0001${path}`;
      if (!blobPaths.has(key)) blobPaths.set(key, { sha, path, at: short });
    }
  }
  const uniq = [...blobPaths.values()];
  const contents = readBlobs([...new Set(uniq.map((u) => u.sha))]);
  const doneContent = new Set();
  for (const { sha, path, at } of uniq) {
    scanPath(`${path}@${at}`, path, matcher);
    if (SKIP_CONTENT.has(path) || doneContent.has(sha)) continue;
    doneContent.add(sha);
    scanText(`${path}@${at}`, contents.get(sha) ?? "", matcher);
  }
}

// ---------------------------------------------------------------- digests
function digestsFor(key) {
  const terms = [...loadTermKeys().keys()].sort();
  const fp = hmac(key, "fingerprint\n" + terms.join("\n"));
  return { terms, fp };
}
function buildDigests() {
  const key = loadKey();
  if (!key) die("No scan key. Run: node scripts/privacy-scan.mjs --init-key");
  if (!existsSync(TERMS_FILE)) die(`No private term list at ${TERMS_FILE}`);
  const { terms, fp } = digestsFor(key);
  const set = new Set(terms.map((t) => hmac(key, t)));
  while (set.size % PAD_TO !== 0 || set.size === 0) set.add(randomBytes(DIGEST_HEX / 2).toString("hex"));
  mkdirSync(dirname(DIGESTS_FILE), { recursive: true });
  writeFileSync(DIGESTS_FILE,
    "# Skaldleaf privacy digests. Keyed hashes only; padded with random entries.\n" +
    "# Regenerate with: node scripts/privacy-scan.mjs --build-digests\n" +
    `# fingerprint ${fp}\n` + [...set].sort().join("\n") + "\n");
  console.log(`Wrote ${DIGESTS_FILE} (${set.size} entries).`);
}
function digestsFresh() {
  const key = loadKey();
  if (!key || !existsSync(TERMS_FILE) || !existsSync(DIGESTS_FILE)) return null;
  const m = readFileSync(DIGESTS_FILE, "utf8").match(/^# fingerprint ([0-9a-f]+)$/m);
  return !!m && m[1] === digestsFor(key).fp;
}
function initKey() {
  if (existsSync(KEY_FILE)) { console.log(`Key already exists: ${KEY_FILE}`); return; }
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(KEY_FILE, randomBytes(32).toString("hex") + "\n");
  chmodSync(KEY_FILE, 0o600);
  console.log(`Created ${KEY_FILE}. Store the same value as the GitHub secret SKALDLEAF_SCAN_KEY:\n  gh secret set SKALDLEAF_SCAN_KEY < "${KEY_FILE}"`);
}

// ---------------------------------------------------------------- main
function die(msg) { console.error(`privacy-scan: ${msg}`); process.exit(2); }
function required() {
  if (process.env.SKALDLEAF_REQUIRE_TERMS === "1") return true;
  try { return gitStr(["config", "--get", "skaldleaf.privacyRequired"]).trim() === "true"; } catch { return false; }
}

const args = process.argv.slice(2).filter((a) => a !== "--ci");
const mode = args[0];
if (mode === "--init-key") { initKey(); process.exit(0); }
if (mode === "--build-digests") { buildDigests(); process.exit(0); }

const matcher = loadMatcher();
if (matcher.mode === "none") {
  if (required()) die(`private-term check is required here, but no term list (${TERMS_FILE}) or scan key + ${DIGESTS_FILE} was found. Refusing to continue.`);
  console.error("privacy-scan: no private term list found; running generic checks only.");
}

switch (mode) {
  case "--staged": {
    for (const v of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) {
      const m = gitStr(["var", v]).match(/<([^>]*)>/);
      checkIdentity(v === "GIT_AUTHOR_IDENT" ? "author" : "committer", m ? m[1] : "");
    }
    const files = gitStr(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]).split("\0").filter(Boolean);
    for (const f of files) {
      scanPath(f, f, matcher);
      if (!SKIP_CONTENT.has(f)) scanText(f, gitStr(["show", `:${f}`]), matcher);
    }
    if (files.includes(DIGESTS_FILE) === false && digestsFresh() === false)
      console.error("privacy-scan: note: .privacy/digests.txt is out of date with your term list. Run --build-digests.");
    break;
  }
  case "--message": {
    const text = readFileSync(args[1], "utf8").split("\n").filter((l) => !l.startsWith("#")).join("\n");
    scanText("commit message", text, matcher);
    break;
  }
  case "--pre-push": {
    const input = readFileSync(0, "utf8").trim();
    const zero = /^0+$/;
    for (const line of input.split("\n").filter(Boolean)) {
      const [, localSha, , remoteSha] = line.split(" ");
      if (zero.test(localSha)) continue; // deleting a ref
      const range = zero.test(remoteSha) ? [localSha, "--not", "--remotes"] : [`${remoteSha}..${localSha}`];
      const commits = gitStr(["rev-list", ...range]).split("\n").filter(Boolean);
      scanCommits(commits, matcher);
    }
    if (digestsFresh() === false) report(DIGESTS_FILE, "stale-digests", "run --build-digests and commit");
    break;
  }
  case "--history": {
    scanCommits(gitStr(["rev-list", "--all"]).split("\n").filter(Boolean), matcher);
    break;
  }
  case "--tree": {
    const files = gitStr(["ls-files", "-co", "--exclude-standard", "-z"]).split("\0").filter(Boolean);
    for (const f of files) {
      scanPath(f, f, matcher);
      if (SKIP_CONTENT.has(f) || !existsSync(f)) continue;
      const st = lstatSync(f);
      if (st.isSymbolicLink()) scanText(f, readlinkSync(f), matcher); // scan the link target text, as git stores it
      else if (st.isFile()) scanText(f, readFileSync(f, "utf8"), matcher);
    }
    break;
  }
  case "--files": {
    for (const f of args.slice(1)) scanText(f, readFileSync(f, "utf8"), matcher);
    break;
  }
  default:
    die("usage: privacy-scan.mjs --staged | --message <file> | --pre-push | --history | --tree | --files <paths...> | --init-key | --build-digests  [--ci]");
}

if (findings.length) {
  console.error(`\nprivacy-scan: ${findings.length} finding(s) [${matcher.mode} terms]\n`);
  for (const f of findings) console.error(`  ✗ ${f.where}  ${f.rule}${f.text ? `  "${f.text}"` : ""}`);
  console.error("\nRemove or replace these before committing or pushing. Use invented sample data only. See docs/privacy-guard.md.");
  process.exit(1);
}
console.error(`privacy-scan: clean [${matcher.mode} terms]`);
