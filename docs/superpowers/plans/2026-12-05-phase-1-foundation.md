# Skaldleaf Phase 1 (Foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a launchable, unsigned macOS app that opens a vault, stores stories in the `Skaldleaf/` layout, shows them in the story gallery and project shell, and imports existing idea notes by linking to them.

**Architecture:**
- **Tauri 2 shell.** A small Rust module owns all disk access. It resolves every path inside the chosen vault, allows writes only under `<vault>/Skaldleaf/`, and writes atomically.
- **React + TypeScript UI.** The UI talks to the disk through one `VaultFs` interface. In the app it's backed by Tauri commands; in tests, by an in-memory fake.
- **Domain logic.** Frontmatter, story files, and import are pure TypeScript over `VaultFs`, so they're tested without the app.

**Tech Stack:** Tauri 2, Rust (stable via rustup), React 19, TypeScript 5, Vite, Vitest + Testing Library (jsdom), `yaml`, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-store`, Fontsource (Newsreader, Barlow Semi Condensed, Courier Prime).

**Spec:** `docs/design.md` (approved 2026-12-05). Visual reference: `prototype/index.html`. Repo rules: `AGENTS.md`.

## Global Constraints

- Local only. No network requests, telemetry, or remote fonts or assets. Bundle the fonts. CSP: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'`.
- The app writes only inside `<vault>/Skaldleaf/`. Phase 1 fixes the folder name to `Skaldleaf`; making it configurable comes in a later phase. It never moves, renames, or rewrites any other note.
- Storage format is plain Markdown with YAML frontmatter. Unknown frontmatter keys and the note body must survive every edit the app makes.
- Every fixture, test, and sample uses **invented sample data only** (AGENTS.md §1). Reuse the prototype's sample world: The Lighthouse Ledger, Saltglass, Lanternfall, and the rest.
- No headless browser and no Playwright. UI is verified with Vitest + Testing Library, plus the person running `npm run tauri dev`.
- The privacy hooks must stay on. Never use `--no-verify`.
- Builds are unsigned. Bundle id `io.github.cored3sign.skaldleaf`, product name `Skaldleaf`, `minimumSystemVersion` `11.0`, universal binary (Apple Silicon + Intel).
- Pipelines are copied verbatim from the spec, §5:
  - film: Story foundation, Characters & theme, Structure & treatment, First draft, Feedback & rewrites, Protect your work, Pitch package, Send it out
  - book: Premise, Characters & world, Outline, Manuscript draft, Revision & beta readers, Edit & proofread, Query package, Agent submissions
  - game: Concept, World & characters, Narrative design doc, Branching script, Playtest & revise, Polish, Pitch deck, Publisher pitch
- Visual tokens come from the prototype's `:root`:
  - colors: `--paper #f4f6f5`, `--ink #1b2b34`, `--route #c2412d`
  - format tints: film `#e9b8b0`/`#b9675b`, book `#e6c873`/`#a8821f`, game `#a9c99a`/`#4f7d40`
  - top bar `#1b2b34` with `assets/brand/skaldleaf-lockup-light.png` at 30px tall

## Review Focus

1. **The user edits a story note in Obsidian.** If they add their own frontmatter keys, comments, or body text, completing a stage or editing the logline must keep all of it byte-for-byte apart from the changed key. (Task 3: `updateFrontmatter preserves unknown keys, comments, and body`.)
2. **Story titles with `/ : ? " < > | *`, a leading dot, or the same title twice.** These must still create valid, distinct folders, and the title must stay as typed. (Task 3: `storyFolderName sanitizes and de-duplicates`.)
3. **Accented and non-Latin titles** such as "Café Noir" or "Ночной дозор" must round-trip, and must be matched as the same folder in NFC and NFD forms. (Task 3: `storyFolderName normalizes to NFC`; Task 4: `createStory round-trips unicode titles`.)
4. **The vault folder is moved, renamed, or deleted between launches.** The app must show a clear "choose it again" screen and must not crash or write elsewhere. (Task 6: `shows relink screen when saved vault is missing`.)
5. **A broken or hand-made file sits in `Skaldleaf/Stories/`**, for example with no frontmatter, invalid YAML, or an unknown format. The gallery should list every other story and report that file as a problem instead of failing. (Task 4: `listStories skips malformed notes and reports them`.)

---

## File structure

```
package.json                      merge: scripts, deps (keep existing privacy scripts)
index.html  vite.config.ts  tsconfig.json  tsconfig.node.json  vitest.setup.ts
src/
  main.tsx                        React root
  App.tsx                         chooses VaultPicker | Gallery | ProjectShell
  styles/tokens.css               design tokens + font faces
  styles/app.css                  layout and components
  domain/pipeline.ts              PIPELINES, FORMS, Format
  domain/types.ts                 Story, StoryProblem, ImportCandidate
  vault/fs.ts                     VaultFs interface, TauriFs, MemoryFs
  vault/frontmatter.ts            parseNote, updateFrontmatter, stringifyNote
  vault/paths.ts                  ROOT, storyFolderName, storyNotePath
  vault/stories.ts                listStories, createStory, setStage, setLogline
  vault/importNotes.ts            listImportCandidates, guessFormat, importNotes
  state/VaultContext.tsx          provider: fs, stories, problems, refresh, openVault
  state/settings.ts               loadVaultPath, saveVaultPath (plugin-store)
  ui/TopBar.tsx  ui/VaultPicker.tsx  ui/Gallery.tsx  ui/StoryCard.tsx
  ui/RouteLine.tsx  ui/Contours.tsx  ui/NewStoryDialog.tsx
  ui/ProjectShell.tsx  ui/ImportDialog.tsx
  test/sampleVault.ts             invented fixture files for MemoryFs
src-tauri/
  Cargo.toml  tauri.conf.json  build.rs  capabilities/default.json  icons/
  src/main.rs  src/lib.rs (commands + state)  src/vault.rs (pure fs logic + tests)
.github/workflows/ci.yml  .github/workflows/release.yml
```

---

### Task 1: Toolchain and app scaffold

**Files:**
- Create: `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `vitest.setup.ts`, `src/main.tsx`, `src/App.tsx`, `src/ui/TopBar.tsx`, `src/styles/tokens.css`, `src/styles/app.css`, `src-tauri/**` (via `tauri init`), `src/App.test.tsx`
- Modify: `package.json`, `.gitignore` (add `src-tauri/gen/`)

**Interfaces:**
- Produces: `npm run dev`, `npm test` (vitest run), `npm run tauri dev`, `npm run tauri build`; `<TopBar />` renders the lockup image with `alt="Skaldleaf"`.

- [ ] **Step 1: Install Rust.** Run `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y`, then `rustup target add aarch64-apple-darwin x86_64-apple-darwin`. Expected: `~/.cargo/bin/rustc --version` prints 1.8x or later.
- [ ] **Step 2: Add the frontend dependencies.**
  - `npm i react react-dom yaml @tauri-apps/api @tauri-apps/plugin-dialog @tauri-apps/plugin-store @fontsource-variable/newsreader @fontsource/barlow-semi-condensed @fontsource/courier-prime`
  - `npm i -D vite @vitejs/plugin-react typescript @types/react @types/react-dom vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @tauri-apps/cli@^2`
  - Add these scripts: `dev: vite`, `build: tsc -b && vite build`, `test: vitest run`, `tauri: tauri`.
  - Keep the existing `prepare` and `privacy:*` scripts.
- [ ] **Step 3: Initialize Tauri.** Run `npx tauri init --ci --app-name Skaldleaf --window-title Skaldleaf --frontend-dist ../dist --dev-url http://localhost:5173 --before-dev-command "npm run dev" --before-build-command "npm run build"`. Then edit `tauri.conf.json`:
  - identifier `io.github.cored3sign.skaldleaf`
  - window 1280×820, min 960×640
  - the Global Constraints CSP
  - `bundle.macOS.minimumSystemVersion: "11.0"`, `bundle.targets: ["app","dmg"]`
  
  Register `tauri-plugin-dialog` and `tauri-plugin-store` in `lib.rs`. Generate icons with `npx tauri icon assets/brand/icon-512.png`.
- [ ] **Step 4: Write the failing test** `src/App.test.tsx`: `renders the Skaldleaf top bar`. Render `<TopBar />` and assert `getByRole("img", {name: "Skaldleaf"})` exists.
- [ ] **Step 5: Run `npm test`.** Expected: FAIL (TopBar not defined).
- [ ] **Step 6: Implement the shell.**
  - `TopBar`: a 62px `#1b2b34` bar containing the lockup img from `assets/brand/skaldleaf-lockup-light.png` (imported through Vite).
  - `tokens.css`: the Global Constraints tokens, plus the Fontsource imports.
  - `App`: renders TopBar and an empty `<main>`.
- [ ] **Step 7: Verify.**
  - `npm test`: PASS.
  - `npm run build`: exits 0.
  - `cd src-tauri && cargo test`: compiles, 0 tests.
  - Have the person run `npm run tauri dev` and confirm a window opens with the lockup.
- [ ] **Step 8: Commit.** `git add -A && git commit -m "feat: scaffold Tauri 2 + React app shell"` (the hooks run the privacy scan).

### Task 2: Rust vault module (path guard, atomic writes, listing)

**Files:**
- Create: `src-tauri/src/vault.rs`
- Modify: `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml` (dev-dep `tempfile = "3"`)

**Interfaces:**
- Produces, in Rust: `pub fn resolve(root: &Path, rel: &str) -> Result<PathBuf, VaultError>`, `pub fn resolve_writable(root: &Path, app_folder: &str, rel: &str) -> Result<PathBuf, VaultError>`, `pub fn atomic_write(path: &Path, contents: &str, create_new: bool) -> Result<(), VaultError>`, `pub fn list_markdown(root: &Path, dir: &str) -> Result<Vec<String>, VaultError>` (vault-relative POSIX paths, sorted, skipping any path segment that starts with `.`).
- Produces these Tauri commands. Errors are `String` messages, and paths are vault-relative POSIX.
  - `vault_open(path) -> {path, name}`: stores the canonical root in `State<VaultState>`.
  - `vault_list_md(dir) -> Vec<String>`
  - `vault_read(rel) -> String`
  - `vault_write(rel, contents, create_new) -> ()`
  - `vault_exists(rel) -> bool`
  - `vault_close()`

- [ ] **Step 1: Write the failing tests** in `vault.rs` `#[cfg(test)]`, using `tempfile::tempdir()`:
  - `resolve_rejects_parent_and_absolute`: `"../x.md"`, `"a/../../x.md"`, and `"/etc/hosts"` all return `Err`.
  - `resolve_rejects_symlink_escape`: a symlink inside the vault pointing outside it gives `Err` for reads through it.
  - `resolve_writable_only_under_app_folder`: `"Notes/a.md"` gives `Err`, and `"Skaldleaf/Stories/A/A.md"` gives `Ok`.
  - `atomic_write_creates_parents_and_replaces`: write, then overwrite. The final content is the second write, and no `*.tmp` files remain in the directory.
  - `atomic_write_create_new_fails_if_exists`.
  - `list_markdown_skips_dot_dirs_and_non_md`: `.obsidian/x.md` and `.trash/y.md` are excluded, `img.png` is excluded, and `A/b.md` is included as `"A/b.md"`.
- [ ] **Step 2: Run `cargo test`.** Expected: FAIL (unresolved functions).
- [ ] **Step 3: Implement `vault.rs`.**
  - `resolve` rejects absolute paths and `..` components, joins the path, canonicalizes the deepest existing ancestor, and requires `starts_with(canonical root)`.
  - `atomic_write` writes `<name>.<random>.tmp` in the same directory, fsyncs it, then renames it over the target. With `create_new`, it checks for an existing target first and errors if found.
  - Wire the commands in `lib.rs`. The app folder name is the constant `"Skaldleaf"` for now.
- [ ] **Step 4: Run `cargo test`.** Expected: 6 passed.
- [ ] **Step 5: Commit.** `feat(vault): scoped, atomic vault access in Rust`

### Task 3: Frontmatter and paths

**Files:**
- Create: `src/vault/frontmatter.ts`, `src/vault/paths.ts`, `src/vault/frontmatter.test.ts`, `src/vault/paths.test.ts`

**Interfaces:**
- Produces:
  - `parseNote(text: string): { data: Record<string, unknown>; body: string; hasFrontmatter: boolean; error?: string }`
  - `updateFrontmatter(text: string, patch: Record<string, unknown>): string`
  - `stringifyNote(data: Record<string, unknown>, body: string): string`
  - `ROOT = "Skaldleaf"`
  - `storyFolderName(title: string, taken: ReadonlySet<string>): string`
  - `storyNotePath(folder: string): string`, which returns `Skaldleaf/Stories/<folder>/<folder>.md`

- [ ] **Step 1: Write the failing tests.**
  - `parseNote reads frontmatter and body`: `"---\nskaldleaf: story\nstage: 2\n---\n# Hi\n"` gives `data.stage === 2`, `body === "# Hi\n"`, and `hasFrontmatter` true.
  - `parseNote reports invalid YAML without throwing`: `"---\nstage: [\n---\n"` gives an `error` that is a non-empty string.
  - `updateFrontmatter preserves unknown keys, comments, and body`: the input has `mykey: 1`, a `# my comment` line, `stage: 2`, and the body `"Free text\n"`. Patching `{stage: 3}` gives output that equals the input with only `stage: 2` replaced by `stage: 3`.
  - `updateFrontmatter adds frontmatter to a plain note`: `"Body"` patched with `{a: 1}` gives `"---\na: 1\n---\nBody"`.
  - `storyFolderName sanitizes and de-duplicates`:
    - `"Night/Day: Part 1?"` gives `"Night-Day- Part 1"`
    - `".hidden"` gives `"hidden"`
    - `"Saltglass"` with `taken` containing `{"Saltglass"}` gives `"Saltglass 2"`
    - `""` gives `"Untitled"`
  - `storyFolderName normalizes to NFC`: `"Café Noir"` gives `"Café Noir"` (NFC). If `taken` holds `"Café Noir"`, the result is `"Café Noir 2"`.
- [ ] **Step 2: Run `npx vitest run src/vault`.** Expected: FAIL.
- [ ] **Step 3: Implement both files.**
  - Use `yaml`'s `parseDocument` and `doc.set`, then `doc.toString()`, so key order and comments survive.
  - Sanitizing replaces `/\:*?"<>|` with `-`, trims dots and whitespace at the ends, collapses repeated spaces, and limits the name to 120 characters.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(vault): frontmatter round-trip and safe story paths`

### Task 4: VaultFs and stories

**Files:**
- Create: `src/vault/fs.ts`, `src/domain/pipeline.ts`, `src/domain/types.ts`, `src/vault/stories.ts`, `src/test/sampleVault.ts`, `src/vault/stories.test.ts`

**Interfaces:**
- Consumes: Task 3 exports, and Task 2 command names.
- Produces:
  - `interface VaultFs { listMarkdown(dir: string): Promise<string[]>; read(rel: string): Promise<string>; write(rel: string, contents: string, opts?: { createNew?: boolean }): Promise<void>; exists(rel: string): Promise<boolean> }`
  - `class TauriFs implements VaultFs`, which calls `invoke("vault_list_md" | "vault_read" | "vault_write" | "vault_exists")`.
  - `class MemoryFs implements VaultFs`, built with `constructor(files: Record<string, string>)`. It exposes `files` and rejects writes outside `Skaldleaf/`, the same way the Rust module does.
  - `type Format = "film" | "book" | "game"`
  - `PIPELINES: Record<Format, readonly string[]>` (verbatim from the spec)
  - `FORMS: Record<Format, readonly string[]>`, with these values:
    - film: `["Feature film", "TV pilot", "Short"]`
    - book: `["Novel", "Novella", "Nonfiction proposal"]`
    - game: `["Narrative adventure", "Interactive fiction"]`
  - `interface Story { folder: string; title: string; format: Format; form: string; stage: number; logline: string; source?: string; path: string }`
  - `interface StoryProblem { path: string; reason: string }`
  - `listStories(fs): Promise<{ stories: Story[]; problems: StoryProblem[] }>`
  - `createStory(fs, input: { title: string; format: Format; form: string; logline?: string; source?: string }): Promise<Story>`
  - `setStage(fs, story: Story, stage: number): Promise<Story>`, which clamps the stage to 1–8.
  - `setLogline(fs, story: Story, logline: string): Promise<Story>`
- A story note's frontmatter has these keys: `skaldleaf: story`, `title`, `format`, `form`, `stage`, `logline`, optional `source: "[[Note title]]"`, and `created: YYYY-MM-DD`. Its body is `## Synopsis\n\n## Notes\n`.
- `sampleVault.ts` exports `sampleFiles(): Record<string,string>`. It contains three invented stories (The Lighthouse Ledger, film, stage 2; Saltglass, film, stage 3; Lanternfall, game, stage 1) and two idea notes outside `Skaldleaf/`: `Ideas/The Orchard Accord.md` with tags `[book ideas]`, and `Ideas/Tin Crown.md` with tags `[movie ideas]`.

- [ ] **Step 1: Write the failing tests.**
  - `listStories reads the sample vault`: returns 3 stories sorted by title, and `Saltglass.stage === 3`.
  - `listStories skips malformed notes and reports them`: add `Skaldleaf/Stories/Broken/Broken.md` with `"---\nstage: [\n---\n"` and `Skaldleaf/Stories/Odd/Odd.md` with `format: poem`. The result still has 3 stories and 2 problems, with reasons `"invalid frontmatter"` and `"unknown format: poem"`.
  - `createStory writes the layout and avoids collisions`: creating "Saltglass" again gives `folder === "Saltglass 2"`, and the file exists at `Skaldleaf/Stories/Saltglass 2/Saltglass 2.md` with `stage: 1`.
  - `createStory round-trips unicode titles`: "Ночной дозор" creates the story, and `listStories` shows that exact title.
  - `setStage clamps and preserves other content`: setting stage 9 gives 8, and a `mykey: keep` line added earlier is still present.
  - `MemoryFs rejects writes outside Skaldleaf`: writing `"Ideas/x.md"` rejects.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `fs.ts`, `pipeline.ts`, `types.ts`, `stories.ts`, and `sampleVault.ts`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(stories): story files over VaultFs with sample vault fixture`

### Task 5: Import idea notes

**Files:**
- Create: `src/vault/importNotes.ts`, `src/vault/importNotes.test.ts`

**Interfaces:**
- Consumes: `VaultFs`, `createStory`, `parseNote`, `ROOT`.
- Produces:
  - `interface ImportCandidate { path: string; title: string; tags: string[]; guessedFormat: Format; alreadyImported: boolean }`
  - `listImportCandidates(fs): Promise<ImportCandidate[]>`: every `.md` file outside `Skaldleaf/`, with the title taken from the file name.
  - `guessFormat(tags: string[]): Format`: a tag containing "book" or "novel" means book; a tag containing "game" means game; anything else means film.
  - `importNotes(fs, picks: { path: string; title: string; format: Format; form: string }[]): Promise<Story[]>`: creates stories with `source: "[[<file name without .md>]]"`.

- [ ] **Step 1: Write the failing tests.**
  - `lists notes outside the app folder only`: with the sample vault, the paths are exactly `["Ideas/The Orchard Accord.md", "Ideas/Tin Crown.md"]`.
  - `guessFormat`: `["book ideas"]` gives book, `["games"]` gives game, and `[]` gives film.
  - `import links and never modifies the original`: snapshot the original's text, import Tin Crown, and confirm the original's text is unchanged, the story's `source === "[[Tin Crown]]"`, and the story's format is film.
  - `marks already imported notes`: after importing Tin Crown, its candidate has `alreadyImported === true`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `alreadyImported` compares each candidate's wikilink target against every story's `source`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(import): link existing idea notes as stories`

### Task 6: Vault picker, persistence, relink

**Files:**
- Create: `src/state/settings.ts`, `src/state/VaultContext.tsx`, `src/ui/VaultPicker.tsx`, `src/ui/VaultPicker.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Produces:
  - `loadVaultPath(): Promise<string | null>` and `saveVaultPath(p: string | null): Promise<void>`, using plugin-store file `settings.json`, key `vaultPath`.
  - `<VaultProvider initialFs?: VaultFs>`. Passing `initialFs` (used by tests) starts at `status: "open"` with that fs and makes no Tauri calls. It exposes `useVault(): { status: "none" | "missing" | "open"; vaultName?: string; missingPath?: string; stories: Story[]; problems: StoryProblem[]; fs?: VaultFs; refresh(): Promise<void>; chooseVault(): Promise<void> }`.
  - `chooseVault` opens a directory picker (`open({ directory: true })`), calls `vault_open`, saves the path, and loads the stories.
  - On startup, a saved path that fails `vault_open` sets `status: "missing"`.
  - `refresh()` also runs on window `focus`.
- Exact copy:
  - First run: heading "Choose your vault", body "Skaldleaf keeps its files in a Skaldleaf folder inside your vault and never changes your other notes.", button "Choose vault folder".
  - Missing: heading "Your vault moved", body "Skaldleaf can't find the vault at {path}. It may have been moved or renamed.", button "Choose it again".

- [ ] **Step 1: Write the failing tests**, mocking `@tauri-apps/api/core` and the plugins with `vi.mock`:
  - `shows the first-run picker when no vault is saved`: the "Choose vault folder" button is present.
  - `shows relink screen when saved vault is missing`: the saved path is `/Volumes/Gone/Vault` and `vault_open` rejects. The text "can't find the vault at /Volumes/Gone/Vault" appears, plus a "Choose it again" button.
  - `opens the gallery after choosing`: the dialog resolves a path and `vault_open` resolves. `saveVaultPath` is called with that path, and the status becomes `"open"`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, with App switching on `status`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(app): vault picker with saved path and relink`

### Task 7: Story gallery and new story

**Files:**
- Create: `src/ui/Gallery.tsx`, `src/ui/StoryCard.tsx`, `src/ui/RouteLine.tsx`, `src/ui/Contours.tsx`, `src/ui/NewStoryDialog.tsx`, `src/ui/Gallery.test.tsx`

**Interfaces:**
- Consumes: `useVault`, `createStory`, `PIPELINES`, `FORMS`.
- Produces:
  - `<Gallery onOpen={(folder: string) => void} />`
  - `<RouteLine stage={number} total={8} big?={boolean} labels?={readonly string[]} />`, ported from the prototype's `routeSVG`. The big variant uses centred column stops with HTML grid labels.
  - `<Contours seed={string} tint={string} />`, ported from `contours()`.
- Behavior and copy:
  - Heading "Your stories".
  - Filter chips "All N", "Film & TV N", "Books N", "Games N".
  - Each card shows the form label, title, logline, route, and "Stage n · {stage name}".
  - Empty state: "No stories yet. Start one, or import an idea note from your vault."
  - Buttons "Start a story" and "Import notes".
  - Problems banner: "{n} file(s) in Skaldleaf/Stories couldn't be read." with the paths listed.
  - The load animation is the prototype's surveyor's pen. It's skipped under `prefers-reduced-motion`.

- [ ] **Step 1: Write the failing tests**, using `<VaultProvider initialFs={new MemoryFs(sampleFiles())}>`:
  - `lists sample stories with stage names`: "The Lighthouse Ledger" appears with "Stage 2 · Characters & theme".
  - `filters by format`: clicking "Games 1" leaves only Lanternfall.
  - `creates a story`: open "Start a story", type "Tin Crown", choose Film & TV → Feature film, and click "Create story". "Tin Crown" appears, and `fs.files` has its note.
  - `shows problems banner`: with a broken note added, "1 file in Skaldleaf/Stories couldn't be read." appears.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, porting the markup and CSS from `prototype/index.html` (gallery and card sections).
- [ ] **Step 4: Run.** Expected: PASS. The person checks it visually with `npm run tauri dev`.
- [ ] **Step 5: Commit.** `feat(ui): story gallery and new story dialog`

### Task 8: Project shell

**Files:**
- Create: `src/ui/ProjectShell.tsx`, `src/ui/ProjectShell.test.tsx`
- Modify: `src/App.tsx` (gallery ↔ project, using the View Transitions API when available)

**Interfaces:**
- Consumes: `setStage`, `setLogline`, `RouteLine`, `Contours`.
- Produces: `<ProjectShell folder={string} onBack={() => void} />`.
- Behavior and copy:
  - The header shows the tint, contours, title, form · format, the big RouteLine with stage labels, and a button "Complete stage {n}". The button is hidden at stage 8.
  - The subnav is headed by the story title and lists, in order: Overview, Story bible, Characters, Plotlines, Scenes, Draft, Versions. Under "Around the story": Project notes, Pipeline checklist, Submissions.
  - Overview: an editable logline that saves on blur, plus "Linked note: [[source]]" when a source exists.
  - The other sections show "{Section} arrives in a later phase."

- [ ] **Step 1: Write the failing tests**:
  - `completes a stage`: on Saltglass, click "Complete stage 3". The header now shows stage 4, "First draft", and the file has `stage: 4`.
  - `edits the logline`: change the text and blur. The file's `logline` is updated, and its other keys are unchanged.
  - `back returns to gallery`: clicking "All stories" calls `onBack`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ui): project shell with stage route and overview`

### Task 9: Import dialog

**Files:**
- Create: `src/ui/ImportDialog.tsx`, `src/ui/ImportDialog.test.tsx`
- Modify: `src/ui/Gallery.tsx` (open it from "Import notes")

**Interfaces:**
- Consumes: `listImportCandidates`, `importNotes`.
- Behavior and copy:
  - Title "Import idea notes", with a search box labelled "Search notes".
  - Each row has a checkbox, the note title, a format select pre-set to `guessedFormat`, and a form select.
  - Already-imported rows are disabled and labelled "Imported".
  - Button "Import {n} notes".
  - Footnote "Originals stay where they are. Each story links back to its note."

- [ ] **Step 1: Write the failing tests**:
  - `pre-selects guessed format`: The Orchard Accord's format select shows "Books".
  - `imports selected notes`: check Tin Crown and click "Import 1 note". The gallery shows Tin Crown, and the original file's text is unchanged.
  - `search filters the list`: typing "orch" leaves one row.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ui): import idea notes dialog`

### Task 10: CI and unsigned release

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/workflows/release.yml`
- Modify: `README.md` (Install section), `docs/design.md` (Roadmap: mark Phase 1 done)

**Interfaces:**
- `ci.yml` runs on push and PR, on `macos-latest`: `npm ci`, `npm test`, `npm run build`, and `cargo test --manifest-path src-tauri/Cargo.toml`.
- `release.yml` runs on tags `v*`:
  1. The privacy scan (`--history --ci`, with the key secret and `SKALDLEAF_REQUIRE_TERMS=1`).
  2. `tauri-apps/tauri-action@v0` with `args: --target universal-apple-darwin`, with no signing env vars.
  3. A **draft** GitHub Release named `Skaldleaf v__VERSION__ (unsigned preview)`.
- The README Install copy:
  - "Download the `.dmg` from Releases and drag Skaldleaf to Applications."
  - "Preview builds are not yet signed by Apple, so macOS blocks the first launch. To open it: try once, then go to System Settings → Privacy & Security and click Open Anyway. (On macOS 14 and earlier you can instead right-click the app and choose Open.)"

- [ ] **Step 1: Verify the local build.** Run `npm run tauri build -- --target universal-apple-darwin`. Expected: `src-tauri/target/universal-apple-darwin/release/bundle/dmg/Skaldleaf_0.1.0_universal.dmg` exists.
- [ ] **Step 2: Have the person install the dmg** and confirm the Gatekeeper steps in the README copy work on their Mac.
- [ ] **Step 3: Add the workflows and README copy.** Run `npm run privacy:scan`. Expected: clean.
- [ ] **Step 4: Commit and push.** Expected: CI green. Then tag `v0.1.0` and push the tag. Expected: a draft release with a universal `.dmg` attached. The person reviews it before publishing.
- [ ] **Step 5: Retake screenshots.** The person captures the real app window (Cmd+Shift+4, then Space) for `assets/screenshots/`, replacing the prototype images. Commit.

---

## Later phases (separate plans, written when Phase 1 ships)

1. **Screenplay pipeline.**
   - Stage tasks with why, how, and done.
   - Characters with page and beneath layers.
   - Scene cards.
   - Fountain editor with live preview and scene ↔ card linking.
   - Versions and the submissions tracker.
   - A file watcher replaces refresh-on-focus.
2. **Library and instancing.** Linked, overridden, and detached instances (`instance_of`, `overrides`, `detached`, `detach_note`), with the required note.
3. **Universes.** The canon map and cross-story roads.
4. **Books and games.** Manuscript tooling, a narrative design doc, and the branching format (an open question in the spec).
5. **Export.** PDF in industry layout, FDX, the query package, and the pitch deck. Then signing and notarization once there's an Apple Developer account.
