# Phase 2: The Story Atlas, full prototype parity — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the Mac app up to everything the approved prototype (`prototype/index.html`) shows, working on real vault files: roadmap items 2 (screenplay pipeline), 3 (library and instancing), and 4 (universes), plus the prototype's full visual and motion layer.

**Architecture:** Every new section is a compact vault note made of `##` sections (design.md §6.3). One section parser/serializer (`src/storage/sections.ts`) reads them and edits one section at a time, leaving every other byte alone. `src/storage/project.ts` loads and saves a story's files; React views render them. Visual tokens, night theme, and motion come straight from the prototype CSS.

**Tech Stack:** Tauri 2, React 19, TypeScript, Vite, Vitest + Testing Library, `yaml`. No new runtime dependencies (Markdown and Fountain rendering are small in-house renderers that build React elements, never HTML strings).

**Spec:** `docs/design.md` (approved 2026-12-05) and its reference prototype `prototype/index.html`.

## Global Constraints

- AGENTS.md §1 applies to every file, test, and commit: invented sample data only (the "Harbor Stories" sample world). Guide text must contain no example drawn from any real vault.
- File access goes through `VaultFs` only; Rust stays the only code that touches disk.
- The user's words are never rewritten: section edits splice only the edited section; frontmatter edits use `updateFrontmatter`.
- Motion: one load moment (surveyor's pen), the card→project morph, and earned moments (stage surveyed, link severed, version stamped). Calm mode and `prefers-reduced-motion` remove everything nonessential.
- Type: Newsreader (story voice), Barlow Semi Condensed (interface), Courier Prime (screenplay pages only).
- Must stay smooth on a 2013 quad-core Intel iMac with 8 GB RAM (the slowest supported dev machine): no per-frame JS loops; SVG/CSS/WAAPI animations only.
- Every view works in both Day survey and Night chart themes.

## File formats (decided here; tasks implement them)

Section = `## Title` up to the next `##` or end of file. Inside a section:
- **Meta:** leading lines `- key: value` (lowercase key, no bold) before any other content.
- **Layers:** `### On the page` and `### Beneath`, each a list of rows `- **Field:** value`.
- Anything else is the section's free text.

| Note | Path kind | Sections |
|---|---|---|
| Overview | `overview` | `## Synopsis` (free text), `## Landmarks` (list of set pieces), `## Notes`, `## Imported` (read-only display). Frontmatter adds optional `genre`, `tone`, `comps` (strings) and `tasks` (map task id → `doing` \| `done`). |
| Bible | `bible` | free sections (Theme, World, Backstory, History of choices…) |
| Characters | `characters` | one per character. Meta: `role`, `instance_of` (`Library/Characters#Name`), `overrides` (comma list of field names), `detached` (`true`), `detach_note`. Layers hold the rows. |
| Scenes | `scenes` | one per scene card, in story order. Meta: `slug` (optional Fountain scene heading it maps to), `act`. Page rows `What happens`, `Background detail`; beneath row `Beneath`. |
| Plotlines | `plotlines` (new kind) | one per thread; free text description, then a list of beats (`- beat`). |
| Notes | `notes` | `## Project notes`: list items `- **Where** (YYYY-MM-DD): text`, newest first. `## Submissions`: a Markdown table `\| Where \| Type \| Status \| Sent \| Deadline \| Response \| Follow-up \|`. |
| Versions | hidden | `.skaldleaf/versions/{key}/v{n}.fountain` plus `.skaldleaf/versions/{key}/versions.json` = `[{n, date, note}]`. |
| Library | `library` folder | `Library/Characters.md`, `Library/Plot devices.md`, `Library/Scenes.md`, `Library/Dialogue.md`; one section per object, same meta/layers as story items, plus free text description. |
| Universe | `universe` | frontmatter `skaldleaf: universe`, `title`, `stories` (story titles). One section per canon entry: meta `kind` (`character` \| `place` \| `event` \| `lore`) and `in <Story title>: <how it's used>` lines; free text = canon lore. |

Plotlines layout defaults: by-story `Stories/{story}/Plotlines.md`, by-type `Plotlines/{story} Plotlines.md`. Vaults created before this phase have no `plotlines` pattern: `parseConfig` derives one from the bible pattern (replace the final `Bible` with `Plotlines` when present, otherwise the bible's folder + `{story} Plotlines.md`) and uses it only if `validateLayout` accepts the result; otherwise the preset default for the folder style.

## Review Focus

1. A vault created in Phase 1 (no `plotlines` key) opens, and nothing on disk changes until the user edits something.
2. Hand-edited notes from Obsidian: sections with odd spacing, CRLF line endings, missing layers, duplicate section titles, a `##` inside a fenced code block. Edits to one section must leave every other byte unchanged.
3. Library edits reach linked instances, but never overridden fields or detached copies; a deleted library object leaves instances showing their own rows with a clear "original not found" notice.
4. Large real content (a 25 KB imported note, a 120-page Fountain draft) renders without freezing on the slowest machine.
5. Calm mode and reduced motion: no animation runs, and every state change is still visible.

---

### Task 1: Section parser and serializer

**Files:** Create `src/storage/sections.ts`, `src/storage/sections.test.ts`.

**Interfaces — Produces:**
```ts
export interface Row { field: string; value: string }
export interface Section { title: string; start: number; end: number; meta: Record<string, string>; page: Row[]; beneath: Row[]; text: string; list: string[] }
export function parseSections(body: string): { preamble: string; sections: Section[] }
export function renderSection(s: { title: string; meta?: Record<string, string>; page?: Row[]; beneath?: Row[]; text?: string; list?: string[] }, eol?: string): string
export function replaceSection(body: string, index: number, next: string): string   // splices [start,end)
export function appendSection(body: string, next: string): string
export function removeSection(body: string, index: number): string
```
`text` is free text with meta, layer subsections and list removed; `list` is the section's top-level `- ` items that aren't meta or rows.

- [ ] Step 1: tests: `parses meta, layers and free text`; `splicing one section leaves every other byte unchanged` (CRLF input, trailing spaces kept); `ignores ## inside fenced code`; `duplicate titles stay separate by index`; `renderSection then parseSections round-trips`; `empty body has no sections`.
- [ ] Step 2: run `npx vitest run src/storage/sections.test.ts`, expect FAIL (module missing).
- [ ] Step 3: implement line-based scanner tracking fences (```/~~~), offsets in the original string, EOL detected from input.
- [ ] Step 4: run, expect PASS.
- [ ] Step 5: commit `feat(storage): section parser and splice serializer for compact notes`.

### Task 2: Plotlines kind, old-config upgrade, versions folder

**Files:** Modify `src/storage/layout.ts` (+test), `src-tauri/src/vault.rs` (+test), `src/test/sampleVault.ts`.

**Produces:** `FILE_KINDS` gains `plotlines` after `scenes` (`KIND_LABELS.plotlines = "Plotlines"`, per-story). `parseConfig` fills a missing `plotlines` as specified above. Rust `writable` also allows `.skaldleaf/versions/**` (still refuses everything else in `.skaldleaf/`).

- [ ] Tests: `parseConfig upgrades a phase-1 config with a derived plotlines path` (both presets); `derived path that fails validation falls back to the preset`; `PRESETS validate clean`; Rust `writable_allows_versions_only`.
- [ ] Verify RED, implement, verify GREEN (`npm test`, `cargo test`), commit `feat(storage): plotlines notes and hidden draft versions`.

### Task 3: Project model (load and save a story's files)

**Files:** Create `src/storage/project.ts`, `src/storage/project.test.ts`; modify `src/domain/types.ts`, `src/storage/stories.ts` (read `genre`, `tone`, `comps`, `tasks`).

**Produces:**
```ts
export interface Character { title: string; role: string; page: Row[]; beneath: Row[]; instanceOf?: string; overrides: string[]; detached: boolean; detachNote?: string; index: number }
export interface SceneCard { title: string; slug?: string; act?: string; what: string; detail: string; beneath: string; index: number }
export interface Plotline { title: string; text: string; beats: string[]; index: number }
export interface ProjectNote { where: string; date: string; text: string }
export interface Submission { where: string; type: string; status: string; sent: string; deadline: string; response: string; followUp: string }
export interface VersionInfo { n: number; date: string; note: string }
export interface Project { story: Story; synopsis: string; landmarks: string[]; imported: string; bible: Section[]; characters: Character[]; scenes: SceneCard[]; plotlines: Plotline[]; notes: ProjectNote[]; submissions: Submission[]; draft: string | null; versions: VersionInfo[] }
export async function loadProject(fs: VaultFs, layout: Layout, story: Story): Promise<Project>
export async function saveOverviewSection(fs, story, title: "Synopsis" | "Landmarks", content: string): Promise<void>
export async function saveSection(fs, layout, story, kind: "bible" | "characters" | "scenes" | "plotlines", index: number | null, section: string): Promise<void> // null = append; creates the file on first use with frontmatter { skaldleaf: kind, story: title }
export async function removeItem(fs, layout, story, kind, index): Promise<void>
export async function addNote(fs, layout, story, note: Omit<ProjectNote, "date">): Promise<void>
export async function saveSubmissions(fs, layout, story, rows: Submission[]): Promise<void>
export async function saveDraft(fs, layout, story, text: string): Promise<void>
export async function saveVersion(fs, story, text: string, note: string): Promise<VersionInfo>
export async function readVersion(fs, story, n: number): Promise<string>
export async function setTask(fs, story, id: string, status: "open" | "doing" | "done"): Promise<Story>
```
Missing files load as empty; a file that can't be read throws with its path.

- [ ] Tests (MemoryFs + sample world): `loads an overview-only story with everything empty`; `loads characters with layers and instance meta`; `saveSection creates the file on first use and appends`; `saveSection replaces only that section`; `addNote puts the newest note first`; `saveSubmissions writes a table and loads it back`; `saveVersion numbers versions and writes versions.json`; `setTask writes the tasks map without touching other frontmatter`.
- [ ] RED, implement, GREEN, commit `feat(storage): load and save a story's bible, characters, scenes, plotlines, notes, drafts and versions`.

### Task 4: Atlas chrome: top nav, themes, motion, toast, full styles

**Files:** Create `src/ui/Tweaks.tsx`, `src/ui/Toast.tsx`, `src/ui/motion.ts`; modify `src/ui/TopBar.tsx`, `src/App.tsx`, `src/state/settings.ts` (+test), `src/styles/tokens.css`, `src/styles/app.css`.

**Produces:** `motionOK(): boolean` (false when `document.body.dataset.motion === "calm"` or reduced motion); `useToast(): (msg: string, icon?: "check" | "flag" | "chain") => void`; settings `loadLook()/saveLook({theme: "day"|"night", motion: "full"|"calm"})`. Top bar: lockup, nav Stories / Library / Universes / Guide (aria-current), vault name with the beacon dot, Switch vault. App view state: `"gallery" | "project" | "library" | "universe" | "guide"`.
Port every prototype rule (night tokens, strata colors, `.seg`, `.layers`, `.drawer`, `.toast`, `.tweaks`, calm-mode overrides, ≤1100px responsive rules).

- [ ] Tests: `Tweaks switches theme and motion and remembers them`; `nav moves between views`; `toast announces in a polite live region`.
- [ ] RED, implement, GREEN, commit `feat(ui): atlas navigation, day and night charts, calm motion, toasts`.

### Task 5: Gallery parity

**Files:** Modify `src/ui/Gallery.tsx`, `src/ui/StoryCard.tsx` (+tests).

**Produces:** stable grid reference `gridRef(key): string` (letter+digit from a hash, e.g. `2C`), progress `progress(story): number` (done tasks ÷ format task count, as `n%`, or "Imported idea" when the story has `imported_from` and no tasks), "In development" chip (stories with any task started), contour drift on hover, FLIP reflow on filter change, the dashed "Start a story" card at the end of the grid.

- [ ] Tests: `gridRef is stable and in range`; `In development filters to stories with started tasks`; `card shows progress or Imported idea`.
- [ ] RED, implement, GREEN, commit `feat(gallery): grid references, progress, in-development filter, reflow and drift`.

### Task 6: Project frame: header ceremony, sub-nav counts, notes rail

**Files:** Modify `src/ui/ProjectShell.tsx` (+test); create `src/ui/NotesRail.tsx`, `src/ui/useProject.ts`.

**Produces:** `useProject(storyKey)` → `{ project, reload, error }` (loads via `loadProject`, reloads on window focus). Header button "Mark stage N surveyed" plants the stake (flag drop, ripple, segment draws, toast "Stage surveyed: X. Next: Y."). Sub-nav shows counts (characters, plotlines, scenes, versions, notes). Notes rail (all sections except Draft) lists notes, adds a whole-project note with the fresh sweep.

- [ ] Tests: `surveying advances the stage and announces it`; `notes rail adds a note to the notes file`; `sub-nav shows item counts`.
- [ ] RED, implement, GREEN, commit `feat(project): stage surveying ceremony, section counts, project notes rail`.

### Task 7: Markdown renderer, Overview, Story bible

**Files:** Create `src/ui/Markdown.tsx` (+test), `src/ui/sections/Overview.tsx`, `src/ui/sections/Bible.tsx` (+tests).

**Produces:** `<Markdown text>` renders headings, paragraphs, lists, blockquotes, emphasis, `*AI-suggested:*` tags as a provenance badge, and `[[links]]` as plain styled text; never `dangerouslySetInnerHTML`. Overview: logline (editable, saves on blur), sub line (form · genre · tone · comps), Synopsis (rendered; Edit → textarea → Save), Landmarks with flag icons (editable list), Imported (collapsed `<details>` showing the imported text). Bible: each section rendered with Edit; "Add a section" (Theme, World, Backstory, History of choices offered as starters).

- [ ] Tests: `Markdown escapes HTML and renders lists and emphasis`; `AI-suggested text gets the provenance badge`; `editing the synopsis saves only that section`; `bible adds a Theme section on first use`.
- [ ] RED, implement, GREEN, commit `feat(project): overview with synopsis and landmarks, story bible`.

### Task 8: Characters with page and beneath layers

**Files:** Create `src/ui/sections/Characters.tsx` (+test), `src/ui/Strata.tsx`.

**Produces:** list + detail exactly as the prototype: segmented On the page / Beneath the surface with sliding thumb, surface clip-path peel revealing the strata cross-section (contours draw in, rows rise), editable rows (click value → input; Enter/blur saves the section), add field, add character. Instances (wired fully in Task 12) show the link bar, override badges, "Clear override", "Override for this story", and the Detach drawer that requires a reason, breaks the chain, and pins the reason as a project note.

- [ ] Tests: `switching layers shows beneath rows and hides page rows from assistive tech`; `editing a field saves that character's section only`; `adding a character appends a section`; `detach requires a reason and records a note`.
- [ ] RED, implement, GREEN, commit `feat(characters): page and beneath layers with the strata reveal, editing, detach`.

### Task 9: Scenes and Plotlines

**Files:** Create `src/ui/sections/Scenes.tsx`, `src/ui/sections/Plotlines.tsx` (+tests).

**Produces:** Scenes: ordered cards (format-tinted header with number and title/slug, What happens, Beneath on a strata band, Background detail), add/edit/reorder (move up/down), act grouping when `act` is set. Plotlines: one card per thread; its beats drawn as stakes along a route line (beats as labels), add/edit thread and beats.

- [ ] Tests: `scene cards render in file order with the beneath band`; `moving a scene rewrites the order`; `plotline beats render as stakes and save`.
- [ ] RED, implement, GREEN, commit `feat(project): scene cards and plotline threads`.

### Task 10: Draft (Fountain) and Versions

**Files:** Create `src/domain/fountain.ts` (+test), `src/ui/sections/Draft.tsx`, `src/ui/sections/Versions.tsx` (+tests).

**Produces:** `parseFountain(src): FountainEl[]` (title page skipped; scene headings incl. forced `.HEADING`; character with extensions; parentheticals; dialogue; transitions; centered `>text<`; notes `[[…]]` and boneyard `/* */` hidden; section `#` and synopsis `=` lines hidden), `pageCount(src)` (≈56 lines/page). Draft (film only): editor left, formatted page right; cursor scene highlights and the matching scene card follows (by `slug`, else by order); act-1 budget bar (25 pp feature, 12 pp TV pilot, 4 pp short); autosave 800 ms after typing stops and on blur; "Save a version" asks for "what changed and why", stamps the chip, toasts. Versions: list with date and note, view a version read-only, "Restore" (confirms; saves the current draft as a new version first). Book and game stories show their format's draft guidance instead (manuscript and branching tooling is roadmap item 5).

- [ ] Tests: fountain `parses headings, characters, dialogue, parentheticals, transitions`; `hides notes and boneyard`; `pageCount`; Draft `typing autosaves the draft file`; `cursor in scene 2 shows scene card 2`; `saving a version stamps v1`; Versions `restore saves current text as a new version first`.
- [ ] RED, implement, GREEN, commit `feat(draft): Fountain editor with live page, scene cards, act budget, versions`.

### Task 11: Pipeline checklist, submissions, and the Guide

**Files:** Create `src/domain/guides.ts` (+test), `src/ui/sections/Pipeline.tsx`, `src/ui/sections/Submissions.tsx`, `src/ui/Guide.tsx` (+tests).

**Produces:** `GUIDES: Record<Format, { stages: { name: string; intro: string; tasks: { id: string; title: string; why: string; how: string[]; done: string }[] }[]; field: { heading: string; body: string[] }[]; glossary: [term: string, meaning: string][] }>` — 8 stages per format matching `PIPELINES`, 3–6 tasks each, written for this repo (industry-standard practice; no real-story examples). Pipeline: stages as accordions with progress, task status (Not started / In progress / Done) saved to frontmatter `tasks`, "Next up" card, finishing a stage's last task offers "Mark stage surveyed". Submissions: table with add/edit, sorted by deadline, "N days left" and due-soon highlight. Guide view (top nav): per-format field guide, programs-to-research list with a "check current rules on their own site" note, glossary.

- [ ] Tests: `every format has 8 stages that match PIPELINES and unique task ids`; `setting a task status writes frontmatter`; `submissions sort by deadline and flag due-soon`; `guide switches format`.
- [ ] RED, implement, GREEN, commit `feat(pipeline): stage checklists with guidance, submissions tracker, field guide`.

### Task 12: Library and instancing

**Files:** Create `src/storage/library.ts` (+test), `src/ui/Library.tsx` (+test); modify `src/ui/sections/Characters.tsx`.

**Produces:**
```ts
export type LibraryKind = "Characters" | "Plot devices" | "Scenes" | "Dialogue";
export interface LibraryItem { kind: LibraryKind; title: string; text: string; page: Row[]; beneath: Row[]; usedIn: string[]; index: number }
export async function loadLibrary(fs, layout, stories: Story[]): Promise<LibraryItem[]>
export function resolveInstance(c: Character, lib: LibraryItem[]): { rows: { page: Row[]; beneath: Row[] }; state: "linked" | "overridden" | "detached" | "missing" | "own"; overridden: Set<string>; original?: LibraryItem }
export async function pullIntoStory(fs, layout, item: LibraryItem, story: Story): Promise<void>
export async function overrideField / clearOverride / detach(fs, layout, story, c: Character, …): Promise<void>
```
Pull targets: Characters → Characters note, Scenes → Scenes note, Plot devices → Plotlines note, Dialogue → a project note. Library view: four columns, cards with "Used in N stories", "Pull into a story" (story picker), add object, edit object (same row editor).

- [ ] Tests: `linked instance shows library values`; `override keeps its own value when the library changes`; `detached copy freezes rows and records the note`; `missing original shows own rows and state missing`; `pull adds an instance section to the story`.
- [ ] RED, implement, GREEN, commit `feat(library): reusable objects, linked, overridden and detached instances`.

### Task 13: Universes

**Files:** Create `src/storage/universes.ts` (+test), `src/ui/Universe.tsx`, `src/ui/universeMap.ts` (+test).

**Produces:** `loadUniverses(fs, layout): Promise<Universe[]>` (`{ title, path, stories: string[], entries: { title, kind, lore, appears: Record<string, string> }[] }`), `saveEntry`, `createUniverse(title, stories)`. `layoutMap(universe, stories)` → deterministic territories (seeded blob paths, spread on the 960×600 sea without overlap), marker positions near the centroid of the stories they join, quadratic road paths. View: universe picker, sea with drifting waves, territories tinted by format, roads that draw in, travelers (SMIL `animateMotion`), marker hover focus, click → side panel ("appears in" list and canon lore on the strata), add an entry, link a story, create a universe. Calm/reduced motion: static roads, no travelers or waves.

- [ ] Tests: `layoutMap is deterministic and territories don't overlap`; `loads entries with kinds and appearances`; `selecting a marker shows where it appears`; `calm mode renders no travelers`.
- [ ] RED, implement, GREEN, commit `feat(universes): canon map with roads, travelers and canon panel`.

### Task 14: Setup without a doubled folder; docs; sample world

**Files:** Modify `src/ui/SetupVault.tsx`, `src/state/VaultContext.tsx` (+tests), `src/test/sampleVault.ts`, `docs/design.md`, `README.md`.

**Produces:** Setup shows the exact folder it will create ("Creates …/Name"). If the chosen location's last folder already has the vault's name, the vault is created there instead of in a same-named subfolder. Sample world gains bible, characters (one linked to a library object), scenes, plotlines, notes, a draft, a library, and one universe so every view has invented demo content. Roadmap marks 2–4 done; README lists the new views.

- [ ] Tests: `choosing a folder named like the vault creates it there`; `preview shows the final path`; App smoke `every top-level view renders with the sample world`.
- [ ] RED, implement, GREEN, commit `fix(setup): no doubled vault folder; docs and sample world for the atlas`.
