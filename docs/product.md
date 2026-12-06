# Product

## Platform

macOS desktop app (Tauri 2)

## Stack

Tauri 2 shell, React + TypeScript + Vite UI, Rust file access scoped to the user's vault folder. Runs fully locally.

## Users

Writers who keep many story ideas scattered across a personal Markdown vault, and who are new to the industry processes for screenwriting, publishing, and games. They work at a desk. Their goal is to become writers who build worlds: to turn ideas into marketable drafts, and to grow interconnected story worlds over time.

## Product Purpose

A private narrative world-building engine. It turns story ideas into drafts ready for submission, following each format's industry-standard methods and processes:

- **Primary:** screenplays (film and TV).
- **Also:** books and game storylines or worlds.

Success means ideas reliably move through a real development pipeline and come out as marketable drafts, while the deeper story world underneath them keeps growing.

## Positioning

One engine for stories and the worlds beneath them, across formats. A screenplay, a novel, and a game can share roots: the same characters, places, events, and lore. Each one is still developed with its own format's tools and industry standards. Every element carries two layers: what appears on the page, and what lies beneath it (motivation, backstory, why a scene matters, the history of choices).

## Operating Context

- **Ideas:** already live as notes in the user's vault, scattered among other notes.
- **Storage:** the engine's data lives as vault notes in its own folder, so links appear in the vault's graph. Fictional characters are kept apart from notes about real people.
- **Use:** focused sessions at a desk, in a native app pointed at the vault folder.

## Capabilities and Constraints

- **Projects in several formats:** screenplay, book, and game narrative. Each format has its own pipeline stages and tools: Fountain for screenplays; manuscript, game-narrative, and branching-story tooling to be decided per format.
- **Navigation:** the home screen is a gallery of projects shown as cards. Each project has its own menu of building blocks, such as overview, story bible, characters, plotlines, scenes, drafts and versions, notes, the pipeline checklist, and submissions.
- **Library:** reusable objects such as characters, plot devices, scenes, and dialogue snippets, each with personas, backstories, qualities, and style.
- **Using a library object in a project:**
  - A linked instance follows the original, but individual details can be overridden for that project.
  - Detaching an instance freezes it as a one-off copy, and the app prompts for a note explaining why.
- **Universes:** canonical, shared characters, places, events, and lore linked across projects and formats, shown as a map.
- **Project notes:** a meta layer for the whole project. Each note can be pinned to a specific item or to the project.
- **Drafting:** screenplay pages are written inside the tool in Fountain. Each scene links to its scene card, and versions are snapshots of the draft.
- **Importing:** existing ideas come in from the vault. Each original note stays in place, linked rather than copied.
- **Standards:** every format follows industry standards and methods.
- **Undecided:** the tools for book and game formats.

## Evidence on Hand

- An interactive prototype with invented sample stories (`prototype/index.html`).
- No testimonials or outside users yet. Don't fabricate any.

## Product Principles

1. **Draft-ready output wins.** Every feature should move an idea closer to a marketable draft in its format.
2. **Respect each format's craft.** Use its standard tools, documents, and pipeline instead of one generic flow.
3. **The world beneath is first-class.** Story bible, backstory, and the "why" sit alongside the page, never hidden as an afterthought.
4. **Shared roots, flexible branches.** Linking, overriding, and detaching let stories share a world without being locked into it.
5. **The vault is home.** Data stays local, as plain notes the user owns, provenance is clear, and fiction stays separate from real-life notes.
