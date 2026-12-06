# Skaldleaf Phase 1 (Foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a launchable, unsigned macOS app that creates its own self-contained vault from a layout template the user defines, opens existing Skaldleaf vaults, shows stories in the gallery and project shell, and imports Markdown, Fountain, and text files.

**Architecture:**
- **Tauri 2 shell.** A small Rust module owns all disk access:
  - it creates vaults only in new or empty folders
  - it resolves every path inside the open vault
  - it writes atomically
  - it reads import files without ever writing to them
- **React + TypeScript UI.** The UI reaches the disk through one `VaultFs` interface. In the app it's backed by Tauri commands; in tests, by an in-memory fake.
- **Pure TypeScript domain.** The layout template, frontmatter, stories, and import are plain TypeScript over `VaultFs`.

**Tech Stack:** Tauri 2, Rust (stable via rustup), React 19, TypeScript 5, Vite, Vitest + Testing Library (jsdom), `yaml`, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-store`, Fontsource (Newsreader, Barlow Semi Condensed, Courier Prime).

**Spec:** `docs/design.md` (approved 2026-12-05; storage model in §6). Visual reference: `prototype/index.html`. Repo rules: `AGENTS.md`.

## Global Constraints

- Local only. No network requests, telemetry, or remote fonts or assets. Bundle the fonts. CSP: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'`.
- Skaldleaf writes only inside the open Skaldleaf vault. It creates a vault only in a new or empty folder, and reads import files without writing to them.
- Never assume or hard-code anyone's folder structure, vault, or file locations. Every location comes from the user's layout template (spec §6.2).
- Stories stay compact (spec §6.3):
  - a new story writes exactly one file, its overview
  - other files are created on first use
  - characters and scenes are `##` sections inside one note
  - nothing is written without a user action
- Storage is plain Markdown with YAML frontmatter, plus `.fountain`. Unknown frontmatter keys and note bodies survive every edit.
- The vault marker is `.skaldleaf/vault.json`: `{ "skaldleaf": 1, "name": string, "layout": Layout, "createdWith": string }`.
- Every fixture, test, and sample uses **invented sample data only** (AGENTS.md §1).
- No headless browser and no Playwright. The UI is verified with Vitest + Testing Library, plus the person running `npm run tauri dev`.
- The privacy hooks must stay on.
- Builds are unsigned. Bundle id `io.github.cored3sign.skaldleaf`, product name `Skaldleaf`, `minimumSystemVersion` `11.0`, universal binary.
- Pipelines are copied verbatim from spec §5:
  - film: Story foundation, Characters & theme, Structure & treatment, First draft, Feedback & rewrites, Protect your work, Pitch package, Send it out
  - book: Premise, Characters & world, Outline, Manuscript draft, Revision & beta readers, Edit & proofread, Query package, Agent submissions
  - game: Concept, World & characters, Narrative design doc, Branching script, Playtest & revise, Polish, Pitch deck, Publisher pitch
- Visual tokens come from the prototype's `:root`:
  - colors: `--paper #f4f6f5`, `--ink #1b2b34`, `--route #c2412d`
  - format tints: film `#e9b8b0`/`#b9675b`, book `#e6c873`/`#a8821f`, game `#a9c99a`/`#4f7d40`
  - top bar `#1b2b34` with `assets/brand/skaldleaf-lockup-light.png` at 30px tall

## Review Focus

1. **The user picks an existing, non-empty folder as the new vault's location**, such as their existing notes vault. Skaldleaf must refuse and write nothing there. (Task 2: `create_vault_refuses_non_empty_folder`; Task 6: `setup shows an error for a non-empty folder`.)
2. **The user edits a story note in another editor.** Added frontmatter keys, comments, and body text survive stage and logline edits, unchanged apart from the edited key. (Task 3: `updateFrontmatter preserves unknown keys, comments, and body`.)
3. **A layout pattern escapes the vault, collides with another pattern, or points into `.skaldleaf/` or `.obsidian/`.** The setup screen must block **Create vault** and say which pattern is wrong. (Task 4: `validateLayout flags unsafe and colliding patterns`.)
4. **The vault folder is moved or deleted between launches**, or a plain folder that isn't a Skaldleaf vault is chosen in "Open a vault". Show a clear message and never write. (Task 2: `open_vault_requires_marker`; Task 6: `shows relink screen when a recent vault is missing`.)
5. **A broken or hand-made story file** (no frontmatter, invalid YAML, unknown format). The gallery lists every other story and reports that file. (Task 5: `listStories skips malformed notes and reports them`.)

---

## File structure

```
package.json  index.html  vite.config.ts  tsconfig.json  tsconfig.node.json  vitest.setup.ts
src/
  main.tsx  App.tsx
  styles/tokens.css  styles/app.css
  domain/pipeline.ts           PIPELINES, FORMS, Format
  domain/types.ts              Story, StoryProblem
  vault/fs.ts                  VaultFs, TauriFs, MemoryFs, ImportReader
  vault/layout.ts              FileKind, Layout, PRESETS, validateLayout, resolvePath, previewTree, VaultConfig
  vault/frontmatter.ts         parseNote, updateFrontmatter, stringifyNote
  vault/names.ts               safeName
  vault/stories.ts             listStories, createStory, setStage, setLogline, ensureFile
  vault/importFiles.ts         guessFormat, importFiles
  state/settings.ts            recent vaults + saved templates (plugin-store)
  state/VaultContext.tsx       provider and useVault()
  ui/TopBar.tsx  ui/Welcome.tsx  ui/SetupVault.tsx  ui/Gallery.tsx  ui/StoryCard.tsx
  ui/RouteLine.tsx  ui/Contours.tsx  ui/NewStoryDialog.tsx  ui/ProjectShell.tsx  ui/ImportDialog.tsx
  test/sampleVault.ts          invented fixture vault (By story layout)
src-tauri/  Cargo.toml  tauri.conf.json  capabilities/default.json  icons/
  src/main.rs  src/lib.rs (commands, state)  src/vault.rs (pure fs logic + tests)
.github/workflows/ci.yml  .github/workflows/release.yml
```

---

### Task 1: Toolchain and app scaffold

**Files:**
- Create: `index.html`, `vite.config.ts`, `tsconfig*.json`, `vitest.setup.ts`, `src/main.tsx`, `src/App.tsx`, `src/ui/TopBar.tsx`, `src/styles/*.css`, `src/App.test.tsx`, and `src-tauri/**` (via `tauri init`)
- Modify: `package.json`, `.gitignore` (add `src-tauri/gen/`)

**Interfaces:**
- Produces: `npm run dev`, `npm test`, `npm run tauri dev`, and `npm run tauri build`; `<TopBar />` renders the lockup image with `alt="Skaldleaf"`.

- [ ] **Step 1: Install Rust.** Run `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y`, then `rustup target add aarch64-apple-darwin x86_64-apple-darwin`. Expected: `~/.cargo/bin/rustc --version` prints 1.8x or later.
- [ ] **Step 2: Add the frontend dependencies.**
  - `npm i react react-dom yaml @tauri-apps/api @tauri-apps/plugin-dialog @tauri-apps/plugin-store @fontsource-variable/newsreader @fontsource/barlow-semi-condensed @fontsource/courier-prime`
  - `npm i -D vite @vitejs/plugin-react typescript @types/react @types/react-dom vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @tauri-apps/cli@^2`
  - Add these scripts: `dev: vite`, `build: tsc -b && vite build`, `test: vitest run`, `tauri: tauri`. Keep `prepare` and `privacy:*`.
- [ ] **Step 3: Initialize Tauri.** Run `npx tauri init --ci --app-name Skaldleaf --window-title Skaldleaf --frontend-dist ../dist --dev-url http://localhost:5173 --before-dev-command "npm run dev" --before-build-command "npm run build"`. Then edit `tauri.conf.json`:
  - identifier `io.github.cored3sign.skaldleaf`
  - window 1280×820, min 960×640
  - the Global Constraints CSP
  - `bundle.macOS.minimumSystemVersion "11.0"`, `bundle.targets ["app","dmg"]`
  
  Register the dialog and store plugins. Generate icons with `npx tauri icon assets/brand/icon-512.png`.
- [ ] **Step 4: Write the failing test** `renders the Skaldleaf top bar`: `getByRole("img", {name: "Skaldleaf"})`.
- [ ] **Step 5: Run `npm test`.** Expected: FAIL.
- [ ] **Step 6: Implement** TopBar (62px, `#1b2b34`, lockup imported through Vite), `tokens.css`, and an App that renders TopBar and `<main>`.
- [ ] **Step 7: Verify.**
  - `npm test`: PASS.
  - `npm run build`: exits 0.
  - `cargo test` in `src-tauri`: compiles.
  - The person runs `npm run tauri dev` and confirms the window and the lockup.
- [ ] **Step 8: Commit.** `feat: scaffold Tauri 2 + React app shell`

### Task 2: Rust vault module

**Files:**
- Create: `src-tauri/src/vault.rs`
- Modify: `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml` (dev-dependency `tempfile = "3"`)

**Interfaces:**
- Produces, in Rust:
  - `create_vault(dir: &Path) -> Result<PathBuf, VaultError>`: creates `dir` if it's missing; errors with `NotEmpty` if it exists and has any entry other than `.DS_Store`.
  - `open_vault(dir: &Path) -> Result<PathBuf, VaultError>`: returns the canonical root; errors with `NotAVault` if `.skaldleaf/vault.json` is missing.
  - `resolve(root: &Path, rel: &str) -> Result<PathBuf, VaultError>`
  - `atomic_write(path: &Path, contents: &str, create_new: bool) -> Result<(), VaultError>`
  - `list_files(root: &Path, dir: &str, exts: &[&str]) -> Result<Vec<String>, VaultError>`: returns sorted, vault-relative POSIX paths, skipping any segment that starts with `.`.
  - `read_import(path: &Path) -> Result<(String, String), VaultError>`: returns (file name, contents). Only `md`, `markdown`, `fountain`, and `txt` files, regular files only, at most 2 MiB.
- Produces these Tauri commands. Errors are messages; paths are vault-relative POSIX.
  - `vault_create(dir) -> {path, name}` and `vault_open(dir) -> {path, name}`: both set `State<VaultState>`.
  - `vault_list(dir, exts) -> Vec<String>`
  - `vault_read(rel) -> String`
  - `vault_write(rel, contents, create_new) -> ()`
  - `vault_exists(rel) -> bool`
  - `vault_close()`
  - `import_read(path) -> {name, contents}`

- [ ] **Step 1: Write the failing tests** (`tempfile::tempdir()`):
  - `create_vault_refuses_non_empty_folder`: a dir containing `note.md` gives `Err(NotEmpty)`, and the dir's contents are unchanged afterwards. A dir with only `.DS_Store` gives `Ok`.
  - `open_vault_requires_marker`: a plain dir gives `Err(NotAVault)`, and a dir with `.skaldleaf/vault.json` gives `Ok`.
  - `resolve_rejects_parent_absolute_and_symlink_escape`: `"../x.md"`, `"a/../../x.md"`, `"/etc/hosts"`, and a path through a symlink that points outside the vault all give `Err`.
  - `atomic_write_creates_parents_and_replaces`: after the write, no `*.tmp` files remain.
  - `atomic_write_create_new_fails_if_exists`.
  - `list_files_skips_dot_dirs_and_filters_ext`: `.skaldleaf/x.md` and `.obsidian/y.md` are excluded, `a.png` is excluded when `exts=["md"]`, and `Stories/A/A.md` is included.
  - `read_import_limits_type_and_size`: `.png` gives `Err`, a 3 MiB `.md` gives `Err`, and a small `.fountain` gives `Ok` with its contents.
- [ ] **Step 2: Run `cargo test`.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `resolve` rejects absolute paths and `..` components, canonicalizes the deepest existing ancestor, and requires `starts_with(root)`.
  - `atomic_write` writes a temp file in the target directory, fsyncs it, and renames it into place.
  - Wire the commands in `lib.rs`.
- [ ] **Step 4: Run `cargo test`.** Expected: 7 passed.
- [ ] **Step 5: Commit.** `feat(vault): scoped vault creation, access, and read-only import in Rust`

### Task 3: Frontmatter and safe names

**Files:**
- Create: `src/vault/frontmatter.ts`, `src/vault/names.ts`, and their tests

**Interfaces:**
- Produces:
  - `parseNote(text): { data: Record<string, unknown>; body: string; hasFrontmatter: boolean; error?: string }`
  - `updateFrontmatter(text, patch: Record<string, unknown>): string`
  - `stringifyNote(data, body): string`
  - `safeName(title: string, taken: ReadonlySet<string>): string`

- [ ] **Step 1: Write the failing tests.**
  - `parseNote reads frontmatter and body`
  - `parseNote reports invalid YAML without throwing`
  - `updateFrontmatter preserves unknown keys, comments, and body`: the input has `mykey: 1`, a `# my comment` line, `stage: 2`, and the body `"Free text\n"`. Patching `{stage: 3}` changes only that line.
  - `updateFrontmatter adds frontmatter to a plain note`
  - `safeName sanitizes and de-duplicates`:
    - `"Night/Day: Part 1?"` gives `"Night-Day- Part 1"`
    - `".hidden"` gives `"hidden"`
    - `"Saltglass"` with `{"Saltglass"}` taken gives `"Saltglass 2"`
    - `""` gives `"Untitled"`
  - `safeName normalizes to NFC`: `"Café Noir"` gives `"Café Noir"`, and with that name taken the result is `"Café Noir 2"`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Use `yaml` `parseDocument`/`doc.set`/`toString` to preserve order and comments.
  - Sanitizing replaces `/\:*?"<>|` with `-`, trims dots and spaces at the ends, collapses spaces, and limits names to 120 characters.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(vault): frontmatter round-trip and safe names`

### Task 4: Layout template

**Files:**
- Create: `src/vault/layout.ts`, `src/vault/layout.test.ts`

**Interfaces:**
- Produces:
  - `type FileKind = "overview" | "bible" | "characters" | "scenes" | "notes" | "draft" | "assets" | "exports" | "library" | "universe"`
  - `type Layout = Record<FileKind, string>`
  - `PRESETS: { byStory: Layout; byType: Layout }`, with values copied verbatim from spec §6.2.
  - `KIND_LABELS: Record<FileKind, string>`: Story overview, Story bible, Characters, Scenes, Project notes, Screenplay draft, Assets, Exports, Library, Universes.
  - `interface LayoutIssue { kind: FileKind; message: string }`
  - `validateLayout(l: Layout): LayoutIssue[]`
  - `resolvePath(l: Layout, kind: FileKind, vars: { story?: string; universe?: string }): string`
  - `previewTree(l: Layout, stories: string[]): string`
  - `CONFIG_PATH = ".skaldleaf/vault.json"`
  - `interface VaultConfig { skaldleaf: 1; name: string; layout: Layout; createdWith: string }`
- Validation messages (exact):
  - "must stay inside the vault" (absolute path or `..`)
  - "needs {story}" (the per-story kinds: overview, bible, characters, scenes, notes, draft, assets, exports)
  - "needs {universe}" (universe)
  - "folders must end with /" (assets, exports, library)
  - "must end with .md" (overview, bible, characters, scenes, notes, universe)
  - "must end with .fountain" (draft)
  - "uses a reserved folder" (starts with `.skaldleaf/` or `.obsidian/`)
  - "same file as {other label}" (two kinds resolve to the same path for the sample story "Sample")

- [ ] **Step 1: Write the failing tests.**
  - `presets are valid`: `validateLayout(PRESETS.byStory)` and `validateLayout(PRESETS.byType)` both return `[]`.
  - `resolves preset paths`:
    - byStory overview for story "Tin Crown" gives `"Stories/Tin Crown/Tin Crown.md"`
    - byType draft gives `"Scripts/Tin Crown.fountain"`
    - byStory assets gives `"Stories/Tin Crown/Assets/"`
  - `validateLayout flags unsafe and colliding patterns`, one case per message above. For example, `characters: "../Characters.md"` gives `[{kind: "characters", message: "must stay inside the vault"}]`, and `bible` equal to the overview pattern gives `{kind: "bible", message: "same file as Story overview"}`.
  - `previewTree lists only per-story files and shared folders`: for byStory with `["The Lighthouse Ledger", "Saltglass"]`, the output contains `"Stories/"`, `"  Saltglass/"`, `"    Saltglass.md"`, `"Library/"`, and `"Universes/"`. Lines are indented two spaces per level.
- [ ] **Step 2: Run `npx vitest run src/vault/layout`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Substitute `{story}` and `{universe}` with `safeName(value, new Set())` from Task 3. Build the preview from the resolved paths of every kind.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(vault): layout templates with validation and preview`

### Task 5: VaultFs and stories

**Files:**
- Create: `src/vault/fs.ts`, `src/domain/pipeline.ts`, `src/domain/types.ts`, `src/vault/stories.ts`, `src/test/sampleVault.ts`, `src/vault/stories.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - `interface VaultFs { list(dir: string, exts: string[]): Promise<string[]>; read(rel: string): Promise<string>; write(rel: string, contents: string, opts?: { createNew?: boolean }): Promise<void>; exists(rel: string): Promise<boolean> }`
  - `class TauriFs implements VaultFs`
  - `class MemoryFs implements VaultFs`, built with `(files: Record<string,string>)`. It exposes `files` and `writes: string[]` (paths written, in order), and rejects absolute paths and `..`.
  - `type Format = "film" | "book" | "game"`
  - `PIPELINES` (verbatim)
  - `FORMS`:
    - film: `["Feature film", "TV pilot", "Short"]`
    - book: `["Novel", "Novella", "Nonfiction proposal"]`
    - game: `["Narrative adventure", "Interactive fiction"]`
  - `interface Story { key: string; title: string; format: Format; form: string; stage: number; logline: string; importedFrom?: string; path: string }`. Here `key` is the safe name used for `{story}`.
  - `interface StoryProblem { path: string; reason: string }`
  - `listStories(fs, layout): Promise<{ stories: Story[]; problems: StoryProblem[] }>`
  - `createStory(fs, layout, input: { title; format; form; logline?; importedFrom?; body? }): Promise<Story>`
  - `setStage(fs, story, n): Promise<Story>`, which clamps to 1–8.
  - `setLogline(fs, story, text): Promise<Story>`
  - `ensureFile(fs, layout, kind: FileKind, story: Story, initial: string): Promise<string>`: creates the file only if it's missing, and returns its path.
  - `sampleFiles(): Record<string,string>`: a By story vault with `.skaldleaf/vault.json` and three invented stories (The Lighthouse Ledger, film, stage 2; Saltglass, film, stage 3; Lanternfall, game, stage 1).
- Overview frontmatter keys: `skaldleaf: story`, `title`, `format`, `form`, `stage`, `logline`, optional `imported_from`, and `created`. The body is `## Synopsis\n\n## Notes\n`, followed by `## Imported\n\n<body>` when a body is given.
- `listStories` lists `.md` files and matches them against the overview pattern, compiled to a regex with `{story}` → `([^/]+)`.

- [ ] **Step 1: Write the failing tests.**
  - `listStories reads the sample vault`: 3 stories, sorted by title.
  - `listStories skips malformed notes and reports them`: reasons `"invalid frontmatter"` and `"unknown format: poem"`.
  - `createStory writes exactly one file`: after creating "Tin Crown", `fs.writes` equals `["Stories/Tin Crown/Tin Crown.md"]`.
  - `createStory avoids collisions and round-trips unicode`: "Saltglass" gives key `"Saltglass 2"`, and "Ночной дозор" is listed with that exact title.
  - `createStory follows the byType layout`: the overview is written at `"Stories/Tin Crown.md"`.
  - `ensureFile creates on first use only`: the first call writes `Stories/Saltglass/Characters.md`, and the second call writes nothing.
  - `setStage clamps and preserves other content`
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(stories): compact story files over a layout template`

### Task 6: Welcome, vault setup, open, relink

**Files:**
- Create: `src/state/settings.ts`, `src/state/VaultContext.tsx`, `src/ui/Welcome.tsx`, `src/ui/SetupVault.tsx`, and their tests
- Modify: `src/App.tsx`

**Interfaces:**
- Produces:
  - `loadRecent(): Promise<string[]>` and `addRecent(path): Promise<void>` (max 8, most recent first); `loadTemplates(): Promise<Record<string, Layout>>` and `saveTemplate(name, layout)`. All in plugin-store `settings.json`.
  - `<VaultProvider initialFs?: VaultFs initialConfig?: VaultConfig>`. With both props it starts at `status: "open"` and makes no Tauri calls (for tests).
  - `useVault(): { status: "welcome" | "setup" | "missing" | "open"; config?: VaultConfig; missingPath?: string; error?: string; stories: Story[]; problems: StoryProblem[]; fs?: VaultFs; refresh(); startSetup(); createVault(dir: string, name: string, layout: Layout, obsidian: boolean); openVault(dir?: string); closeVault() }`
  - `createVault` calls `vault_create(dir/name)`, then writes `.skaldleaf/vault.json`, and, if `obsidian` is on, `.obsidian/app.json` containing `{"showUnsupportedFiles": true}`.
  - `refresh()` also runs on window focus.
- Exact copy:
  - **Welcome.** Heading "Start a Skaldleaf vault". Body "A Skaldleaf vault is a folder of plain Markdown and Fountain files, laid out the way you choose. It opens in Obsidian too." Buttons "Create a vault" and "Open a vault". A list headed "Recent" follows.
  - **Setup.** Fields "Vault name" and "Location" (with a "Choose…" button). "Layout" radios: "By story", "By type", then any saved templates. A table of `KIND_LABELS` with an editable pattern on each row and an inline issue message. A checkbox "Show Fountain files in Obsidian" (on by default). A preview panel titled "Preview". Buttons "Save as template…" and "Create vault"; Create is disabled while there are issues or no location.
  - **Errors.**
    - Non-empty folder: "That folder isn't empty. Choose an empty folder or a new location so Skaldleaf doesn't mix its files with anything else."
    - Not a vault: "This folder isn't a Skaldleaf vault. Create a new vault, or choose another folder."
    - Missing recent vault: "Skaldleaf can't find the vault at {path}. It may have been moved or renamed." with buttons "Find it" and "Remove from recent".

- [ ] **Step 1: Write the failing tests** (`vi.mock` the Tauri core, dialog, and store modules):
  - `create is disabled until the layout is valid`: editing Characters to `../x.md` shows "must stay inside the vault" and disables "Create vault".
  - `preview updates with the layout`: switching to "By type" makes the preview contain `"Scripts/"`.
  - `setup shows an error for a non-empty folder`: when `vault_create` rejects with `NotEmpty`, the non-empty copy appears and no other write command is called.
  - `creating writes only the marker and the Obsidian setting`: the `vault_write` calls are exactly `.skaldleaf/vault.json` and `.obsidian/app.json`. With the checkbox off, only the marker is written.
  - `opening a plain folder shows the not-a-vault message`
  - `shows relink screen when a recent vault is missing`
  - `saves and reuses a template`: after "Save as template…" with the name "Screenplays", a "Screenplays" radio appears.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** App switches on `status`.
- [ ] **Step 4: Run.** Expected: PASS. The person creates a vault with `npm run tauri dev`, then opens it in Obsidian.
- [ ] **Step 5: Commit.** `feat(app): vault setup with layout template, open, recent, relink`

### Task 7: Story gallery and new story

**Files:**
- Create: `src/ui/Gallery.tsx`, `StoryCard.tsx`, `RouteLine.tsx`, `Contours.tsx`, `NewStoryDialog.tsx`, and `Gallery.test.tsx`

**Interfaces:**
- Consumes: `useVault`, `createStory`, `PIPELINES`, `FORMS`.
- Produces:
  - `<Gallery onOpen={(key: string) => void} />`
  - `<RouteLine stage total={8} big? labels? />`, ported from the prototype's `routeSVG`, with HTML grid labels for the big variant.
  - `<Contours seed tint />`, ported from `contours()`.
- Copy:
  - Heading "Your stories".
  - Chips "All N", "Film & TV N", "Books N", "Games N".
  - Each card shows "Stage n · {stage name}".
  - Empty state: "No stories yet. Start one, or import files you already have."
  - Buttons "Start a story" and "Import files".
  - Problems banner: "{n} file(s) couldn't be read as stories." with the paths listed.
  - The surveyor's-pen load animation is skipped under reduced motion.

- [ ] **Step 1: Write the failing tests** with `<VaultProvider initialFs={new MemoryFs(sampleFiles())} initialConfig={…}>`:
  - `lists sample stories with stage names`
  - `filters by format`
  - `creates a story`: the new card appears and `fs.writes` has exactly one entry.
  - `shows problems banner`
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, porting the prototype's markup and CSS.
- [ ] **Step 4: Run.** Expected: PASS. The person checks it visually.
- [ ] **Step 5: Commit.** `feat(ui): story gallery and new story dialog`

### Task 8: Project shell

**Files:**
- Create: `src/ui/ProjectShell.tsx`, `src/ui/ProjectShell.test.tsx`
- Modify: `src/App.tsx` (gallery ↔ project, with View Transitions when available)

**Interfaces:**
- Produces: `<ProjectShell storyKey={string} onBack={() => void} />`.
- Copy:
  - Header with tint, contours, title, "form · format", the big RouteLine, and a "Complete stage {n}" button (hidden at stage 8).
  - The subnav is headed by the title: Overview, Story bible, Characters, Plotlines, Scenes, Draft, Versions. Under "Around the story": Project notes, Pipeline checklist, Submissions.
  - Overview: an editable logline that saves on blur, plus "Imported from {file name}" when the story was imported.
  - Other sections: "{Section} arrives in a later phase." Opening a section writes nothing.

- [ ] **Step 1: Write the failing tests:**
  - `completes a stage`
  - `edits the logline` (other keys unchanged)
  - `browsing sections writes nothing`: after clicking every subnav item, `fs.writes` is empty.
  - `back returns to gallery`
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(ui): project shell with stage route and overview`

### Task 9: Import files

**Files:**
- Create: `src/vault/importFiles.ts`, `src/vault/importFiles.test.ts`, `src/ui/ImportDialog.tsx`, `src/ui/ImportDialog.test.tsx`
- Modify: `src/ui/Gallery.tsx`

**Interfaces:**
- Consumes: `createStory`, `ensureFile`, `parseNote`, and `ImportReader` (`read(path): Promise<{name, contents}>`, backed by `import_read`).
- Produces:
  - `guessFormat(fileName: string, tags: string[]): Format`: `.fountain` means film; a tag containing book or novel means book; a tag containing game means game; anything else means film.
  - `importFiles(fs, layout, reader, picks: { path: string; title: string; format: Format; form: string }[]): Promise<Story[]>`
    - `.md` and `.txt`: the body, with frontmatter stripped, goes into the overview under `## Imported`.
    - `.fountain`: the file becomes the story's draft, written via `ensureFile(…, "draft", …)`.
    - `imported_from` holds the file name only.
- Dialog copy:
  - Title "Import files". A "Choose files…" button opens a multi-select dialog filtered to md, markdown, fountain, and txt.
  - Each row has a title field (defaults to the file name without extension), a format select, and a form select.
  - Button "Import {n} files".
  - Footnote: "Originals are only read. Each file becomes a new story in this vault."

- [ ] **Step 1: Write the failing tests:**
  - `guessFormat`
  - `imports markdown into the overview`: the overview has `## Imported` with the body, and `imported_from: Tin Crown.md`.
  - `imports fountain as the draft`: the draft path comes from the layout, and the contents are identical.
  - `stores only the file name`: no written file contains the picked path's directory string.
  - `dialog imports picked files`: rows show the guessed formats, and clicking "Import 2 files" adds 2 cards.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.** `feat(import): bring in Markdown, Fountain, and text files`

### Task 10: CI and unsigned release

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/workflows/release.yml`
- Modify: `README.md` (Install), `docs/design.md` (Roadmap: Phase 1 done)

**Interfaces:**
- `ci.yml` runs on push and PR, on `macos-latest`: `npm ci`, `npm test`, `npm run build`, and `cargo test --manifest-path src-tauri/Cargo.toml`.
- `release.yml` runs on tags `v*`:
  1. The privacy scan (`--history --ci`, with the key secret and `SKALDLEAF_REQUIRE_TERMS=1`).
  2. `tauri-apps/tauri-action@v0`, with `--target universal-apple-darwin` and no signing.
  3. A **draft** release named "Skaldleaf v__VERSION__ (unsigned preview)".
- README Install copy:
  - "Download the `.dmg` from Releases and drag Skaldleaf to Applications."
  - "Preview builds are not yet signed by Apple, so macOS blocks the first launch. Try once, then go to System Settings → Privacy & Security and click Open Anyway. (On macOS 14 and earlier you can instead right-click the app and choose Open.)"

- [ ] **Step 1: Run** `npm run tauri build -- --target universal-apple-darwin`. Expected: `…/bundle/dmg/Skaldleaf_0.1.0_universal.dmg` exists.
- [ ] **Step 2: The person installs the dmg** and confirms the Gatekeeper steps.
- [ ] **Step 3: Add the workflows and README copy.** `npm run privacy:scan` is clean.
- [ ] **Step 4: Push.** Expected: CI green. Tag `v0.1.0`. Expected: a draft release with the universal `.dmg`. The person reviews it before publishing.
- [ ] **Step 5: Retake screenshots.** The person captures the real app window (Cmd+Shift+4, then Space) for `assets/screenshots/`. Commit.

---

## Later phases (separate plans)

1. **Screenplay pipeline:** stage tasks; characters and scenes as sections with page and beneath layers; the Fountain editor with live preview and scene ↔ card linking; versions in `.skaldleaf/versions/`; submissions; a file watcher.
2. **Library and instancing:** linked, overridden, and detached instances, recorded under each character's heading.
3. **Universes:** the canon map.
4. **Books and games.**
5. **Export and layout:** export, plus re-applying a layout template to an existing vault (which moves files); then signing and notarization.
