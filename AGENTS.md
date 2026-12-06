# Agent and contributor instructions

These rules apply to everyone who changes this repository, whether human or AI coding agent. `CLAUDE.md` points here. This file is the source of truth.

## 1. Privacy first (hard rules)

Skaldleaf is developed by writers who keep real, unpublished stories in their own vaults. None of that material may ever enter this repository, its history, or anything published from it.

1. **Use invented sample data only.** Every story, title, character, place, line of dialogue, logline, and note in code, tests, fixtures, docs, screenshots, and the prototype must be written from scratch for this repo. Don't copy, paraphrase, rename, or "lightly disguise" anything from a real vault, real notes, or real people.
2. **Never put vault content in the repo.** That means no notes, exports, indexes (such as `.parquet`), `.obsidian/` folders, attachments, or anything derived from them, even "sanitized" ones.
3. **Keep personal details out.** No real names, emails, phone numbers, addresses, employers, or family details. No absolute paths from anyone's machine (`/Users/<name>/…`), and no session or temp paths. Commit with a GitHub `noreply` address.
4. **It all counts.** These rules cover commit messages, branch names, PR and issue text, CI logs, code comments, test names, and generated files, not only source code.
5. **Never bypass the guard.** Don't use `--no-verify`, don't unset `core.hooksPath`, and don't disable or weaken `.github/workflows/privacy-scan.yml` or `scripts/privacy-scan.mjs`. Never print, commit, or upload a private term list, the scan key, or anything else in `~/.config/skaldleaf/`.
6. **When the scan flags something, replace the content.** Don't argue it away. Add a word to your local `allow-terms.txt` only if it's ordinary vocabulary, and never a name or story detail.
7. **Don't launch headless browsers** (for screenshots or verification) unless the person you're working for authorizes it each time. To show a page, give them a file path or URL to open themselves.

## 2. Privacy scan

- Hooks in `.githooks/` run `scripts/privacy-scan.mjs` on every commit (staged files, commit message, identity) and on every push (all outgoing commits). Turn them on with `npm run prepare`.
- CI runs the same scan over the full history and prints only `file:line rule-id`.
- Details, setup, and limitations are in [docs/privacy-guard.md](docs/privacy-guard.md).
- The scan matches whole words and phrases. It can't recognize a story told in different words, so rule 1 is the real protection and the scan is the backstop.

**If private content gets committed:**
- **Not pushed yet:** rewrite local history (`git commit --amend`, `git reset`, or an interactive rebase), then scan again with `npm run privacy:history`.
- **Already pushed:** stop and tell the repository owner. Fixing it means rewriting history (for example with `git filter-repo`), force-pushing, and asking GitHub to purge cached views. Don't open a public issue that describes the content.

## 3. Engineering conventions

- **Platform.** A local macOS app: Tauri 2 shell, React and TypeScript UI, Vite. File access stays scoped to the open Skaldleaf vault. There's no network access by default and no telemetry.
- **Storage.** Skaldleaf creates and owns a self-contained vault (plain Markdown with YAML frontmatter, plus `.fountain`), laid out by a user-defined template ([docs/design.md](docs/design.md) §6). Never assume or hard-code any particular person's folder structure, vault, or file locations. Imported files are only read, never moved or changed. Keep stories compact: files are created on first use, and versions live in the hidden `.skaldleaf/` folder.
- **Standards.** Each format follows its industry-standard process and file formats. Read [docs/design.md](docs/design.md) before adding features.
- **Commits.** Small and descriptive.
