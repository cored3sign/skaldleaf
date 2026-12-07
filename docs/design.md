# Skaldleaf design

> **Status: approved (2026-12-05).** Nothing below is built yet except the prototype (`prototype/index.html`). Next: an implementation plan, then the app scaffold.

## 1. Purpose

Skaldleaf is a local narrative world-building engine. It turns story ideas into drafts ready for submission, and it follows each format's industry-standard process:

- **First:** screenplays (feature film, TV pilot, short).
- **Next:** books (novel, novella, nonfiction proposal) and game narratives (narrative design document, branching script).

Stories in different formats can share roots. A film and a novel might share characters, places, events, and lore. A shared root stays shared; each story still develops with its own format's tools.

**Success:** ideas move steadily through a real pipeline and come out as marketable drafts, while the world beneath them keeps growing.

## 2. Users

The primary user is a writer who has many story ideas scattered across notes, documents, and folders, and who is new to the industry processes for screenwriting, publishing, or games. They work at a desk in focused sessions.

What they need:
- Structure that teaches the process: what to do next, why, and what "done" looks like.
- One place for both the page and the world beneath it.
- Ownership: plain files, local, and private.

## 3. Principles

1. **Draft-ready output wins.** Every feature should move an idea closer to a marketable draft.
2. **Respect each format's craft.** Use each format's standard documents, file formats, and pipeline instead of one generic flow.
3. **The world beneath is first-class.** Motive, backstory, and "why this scene matters" sit next to the page, never hidden.
4. **Shared roots, flexible branches.** Linking, overriding, and detaching let stories share a world without being locked into it.
5. **The vault is home.** Each Skaldleaf vault is a self-contained folder of plain files the user owns, laid out the way they choose, and provenance is always clear.

## 4. Core concepts

| Concept | What it is |
| --- | --- |
| **Story (project)** | One work in one format, with a pipeline stage, sections, and a draft. |
| **Format** | Film & TV, Book, or Game. The format sets the pipeline, the templates, and the draft tool. |
| **Library object** | A reusable character, plot device, scene, or dialogue snippet, with its persona, backstory, qualities, and style. |
| **Instance** | A library object used in a story. It's in one of three states:<br>• **linked:** follows the original<br>• **overridden:** linked, with some details changed for this story<br>• **detached:** a frozen one-off, with a required note explaining why |
| **Universe** | A canon shared across stories: characters, places, events, and rules. Each canon entry records which stories it appears in and how it's used in each. |
| **Layer** | Every character and scene has a *page* layer (what the audience sees) and a *beneath* layer (what is never stated). |
| **Project note** | A meta note for the whole project or pinned to one item, such as a character, scene, or decision. |
| **Version** | A named snapshot of a draft, with what changed and why. |

## 5. Pipelines

Each format has eight stages. Every stage has tasks, and each task has a *why*, a *how*, and a definition of *done*.

| # | Film & TV | Book | Game |
| --- | --- | --- | --- |
| 1 | Story foundation | Premise | Concept |
| 2 | Characters & theme | Characters & world | World & characters |
| 3 | Structure & treatment | Outline | Narrative design doc |
| 4 | First draft | Manuscript draft | Branching script |
| 5 | Feedback & rewrites | Revision & beta readers | Playtest & revise |
| 6 | Protect your work | Edit & proofread | Polish |
| 7 | Pitch package | Query package | Pitch deck |
| 8 | Send it out | Agent submissions | Publisher pitch |

A submissions tracker records where each draft went, when, the response, and the follow-up date.

## 6. Storage: a Skaldleaf vault

Skaldleaf creates and owns its **own vault**: a standalone folder, anywhere on disk, built around Skaldleaf's data. It holds plain Markdown and Fountain files, so it also opens as its own vault in [Obsidian](https://obsidian.md) or in any text editor. Skaldleaf never writes outside it, and it never needs to know how anyone organizes their other files.

### 6.1 Creating a vault

A setup screen runs before any file is written:

1. **Name and location.** The user picks the vault's name and where on disk to create it. The folder must be new or empty.
2. **Layout template.** Start from a preset (*By story* or *By type*), then change any path.
3. **Where things go.** Every kind of file has its own path pattern (§6.2), including Fountain drafts and assets.
4. **Obsidian.** An optional setting, on by default, writes a minimal `.obsidian/app.json` so `.fountain` files are visible in Obsidian.
5. **Preview.** A live folder tree for two sample stories. **Create vault** writes only `.skaldleaf/vault.json`, plus the Obsidian setting if it's on. Folders appear as stories are added.

Templates can be saved in the app and reused for later vaults. They're stored in the app's settings, never in a vault.

### 6.2 Path patterns

Patterns are relative to the vault root. They can use `{story}` and `{universe}`.

| File | *By story* (default) | *By type* |
| --- | --- | --- |
| Story overview | `Stories/{story}/{story}.md` | `Stories/{story}.md` |
| Story bible | `Stories/{story}/Bible.md` | `Bibles/{story} Bible.md` |
| Characters | `Stories/{story}/Characters.md` | `Characters/{story} Characters.md` |
| Scenes | `Stories/{story}/Scenes.md` | `Scenes/{story} Scenes.md` |
| Project notes | `Stories/{story}/Notes.md` | `Notes/{story} Notes.md` |
| Screenplay draft | `Stories/{story}/{story}.fountain` | `Scripts/{story}.fountain` |
| Assets (images, references) | `Stories/{story}/Assets/` | `Assets/{story}/` |
| Exports (PDF, FDX) | `Stories/{story}/Exports/` | `Exports/{story}/` |
| Library | `Library/` | `Library/` |
| Universes | `Universes/{universe}.md` | `Universes/{universe}.md` |
| Logbook | `Logbook.md` | `Logbook.md` |

The setup screen validates every pattern as you type. A pattern must:
- stay inside the vault: not absolute, and no `..`
- include `{story}` if it's a per-story file
- never resolve to the same file as another pattern

Saved versions always go in the hidden `.skaldleaf/versions/{story}/` folder. Obsidian doesn't index or show hidden folders.

### 6.3 Compact files, created on first use

A story never sprawls:

- **A new story is one note:** its overview.
- **Other files appear only when you first write something there.** At most, a story has its overview, bible, characters, scenes, notes, draft, and any assets you add.
- **Characters and scenes are sections, not separate notes.** Each gets a `##` heading inside one note, and links still work: `[[Characters#Inspector Vell]]`. Instance details (`instance_of`, `overrides`, `detached`, `detach_note`) go in a short list directly under the character's heading.
- **Library objects and universe canon** work the same way: one note per kind, with one section per object.
- **No background files.** No caches or indexes are written to visible folders, and nothing is written unless you take an action.

Example story overview (`Stories/Tin Crown/Tin Crown.md`):

```markdown
---
skaldleaf: story
title: Tin Crown
format: film
form: Feature film
stage: 2
logline: A retired stage magician is crowned king of a seaside carnival and takes the job far too seriously.
created: 2026-12-05
---
## Synopsis

## Notes
```

### 6.4 The vault marker

`.skaldleaf/vault.json` identifies a Skaldleaf vault. It holds the format version, the vault name, and its layout patterns. Skaldleaf refuses to open a folder without one: "This folder isn't a Skaldleaf vault. Create a new vault, or choose another folder." The layout is fixed once the vault is created. A later version will add re-applying a template, which moves the files.

### 6.5 Importing

Import brings in files from anywhere on disk, chosen in a file dialog: Markdown, Fountain, or plain text. Each file becomes a new story:

- Markdown and text go into the overview under `## Imported`.
- A Fountain file becomes the draft.

The original files are only read, never moved or changed. A story records only the original's file name (`imported_from`), not where it was stored.

Frontmatter carries each story's structure. **Generated or suggested text is marked** with a provenance tag, so the user's own words are never mixed with suggestions.

## 7. Architecture

- **Shell.** A Tauri 2 native macOS app, with a small bundle and system WebView.
- **UI.** React, TypeScript, and Vite. Views:
  - Gallery
  - Project, with a sub-navigation named after the project
  - Library
  - Universes
  - Guide
- **File layer.** Rust commands scoped to the open Skaldleaf vault: create (setup), read, list, and atomic writes, plus a read-only pass over files the user picks for import. Watching and renaming come later.
- **Parsing.**
  - Markdown and frontmatter in TypeScript.
  - Fountain parsed for the live preview and for scene ↔ card mapping.
  - Export to PDF in industry layout (Courier 12pt, standard margins).
  - Export to Final Draft (FDX) later.
- **State.** The file system is the source of truth. An in-memory index is rebuilt at launch and kept current by the file watcher.
- **Network.** None by default, and no telemetry. Any future AI assistance is opt-in, and every suggestion is tagged.

## 8. Visual direction: "The Story Atlas"

- **Territories.** Stories are territories on a survey map, each tinted by format: rose for film and TV, ochre for books, green for games.
- **Progress is a surveyed route.** Each stage is a stake; finishing one plants the next.
- **"Beneath the surface" is a geological cross-section** under the page layer.
- **Shared canon draws roads** between territories on the Universe map.
- **Type.** Newsreader for the story voice, Barlow Semi Condensed for the interface, and Courier Prime for screenplay pages only.
- **Motion.**
  - One load moment: the surveyor's pen draws the routes.
  - A view morph from card to project.
  - Earned moments: a stage surveyed, a link severed.
  - Calm mode and reduced motion remove everything that isn't essential.

The prototype demonstrates all of this with invented sample stories.

## 9. Roadmap

1. **Foundation.** Done in v0.1.0.
   - Tauri scaffold.
   - Vault setup: layout template, path patterns, live preview, Obsidian option.
   - Open, recent, and relink for existing Skaldleaf vaults.
   - Gallery and project shell.
   - Import of Markdown, Fountain, and text files.
2. **Screenplay pipeline.** Done in the Story Atlas release.
   - Stages and tasks, with a why, a how, and a definition of done for each, plus a field guide per format.
   - Story bible, synopsis, and landmarks.
   - Characters with page and beneath layers.
   - Scene cards and plotlines.
   - Fountain editor with a live page, scene cards that follow the cursor, and an act-one page budget.
   - Versions, project notes, and submissions.
3. **Library and instancing:** linked, overridden, and detached instances, with notes. Done in the Story Atlas release.
4. **Universes:** the canon map and cross-story links. Done in the Story Atlas release.
5. **Momentum:** a logbook of wins, celebrations in proportion, credit for outside work, suggested tasks, Within reach, goals, pitch readiness, a promise rating, and an opt-in second opinion. See `docs/superpowers/specs/2026-12-06-momentum-design.md`.
6. **Books and games:** manuscript tooling, a narrative design doc, and branching scripts.
7. **Export:** PDF, FDX, query package, and pitch deck.

## 10. Open questions

- Book tooling: which manuscript format (Markdown chapters → DOCX standard manuscript format?).
- Game tooling: which branching format (Ink, Yarn Spinner, or Twine)?
- Whether to ship a packaged pipeline guide, or keep the guidance in editable notes.
