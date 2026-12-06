# Skaldleaf

**A local story studio for building worlds and the drafts that come out of them.**

Skaldleaf takes story ideas from rough notes to drafts you can submit. It covers screenplays first, then books and game narratives. Each format follows its own industry process, and every project can share characters, places, and lore with your other projects.

The name joins *skald*, the Norse court poet who carried a people's stories, with *leaf*, the page they end up on.

> **Status: early design.** This repository holds the design draft, an interactive prototype that uses invented sample stories, and the privacy tooling. The macOS app hasn't been scaffolded yet. See [docs/design.md](docs/design.md).

## What it does

- **Stories as projects.** The home screen is a gallery of story cards. Each project has its own sections: overview, story bible, characters, plotlines, scenes, draft, versions, notes, pipeline, and submissions.
- **A pipeline for each format.** Film and TV, books, and games each get their own eight-stage process, from the first idea to the pitch package.
- **Screenplays in Fountain.** You write pages in [Fountain](https://fountain.io), the plain-text screenplay format, with a live formatted preview. Each scene is tied to its scene card.
- **A shared library.** Characters, plot devices, scenes, and dialogue are reusable objects. When you use one in a story, it stays *linked* to the original, you can *override* single details, or you can *detach* it as a one-off. Detaching asks you to note why.
- **Universes.** Shared canon (characters, places, events, rules) lives on a map that shows which stories each piece appears in.
- **The world beneath.** Every character and scene has two layers: what's on the page, and what lies beneath it, such as motive, backstory, and why the scene matters.
- **Your vault is the database.** Everything is stored as Markdown and Fountain files in a folder of your [Obsidian](https://obsidian.md) vault (or any folder of Markdown files). There's no account and no cloud, and you keep every file.

## Try the prototype

The prototype is a single HTML file and runs offline:

```sh
open prototype/index.html
```

All of its stories, characters, and dialogue are invented sample data.

## Planned stack

A native macOS app built with [Tauri 2](https://tauri.app): React and TypeScript for the interface, and Rust for file access scoped to your vault. See [docs/design.md](docs/design.md).

## Contributing

Contributions are welcome. Read [AGENTS.md](AGENTS.md) first. It applies to people and AI coding agents alike, and its main rule is **invented sample data only**.

```sh
npm run prepare        # turn on the privacy git hooks
npm run privacy:scan   # scan your working tree
```

[docs/privacy-guard.md](docs/privacy-guard.md) explains how the hooks and CI keep private writing out of this repository.

## License

[MIT](LICENSE)
