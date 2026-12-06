<p align="center"><img src="assets/brand/skaldleaf-banner.jpg" alt="Skaldleaf: a line drawing of a world tree, a longship, and runestones flowing into open books, manuscript pages, and a map of connected threads." width="100%"></p>

<p align="center"><b>From scattered story ideas to drafts you can send out.</b><br>
A free, open-source story studio for macOS: screenplays first, then novels and game narratives.</p>

<p align="center"><a href="https://cored3sign.github.io/skaldleaf/">Website</a> &nbsp;·&nbsp; <a href="https://cored3sign.github.io/skaldleaf/prototype/">Try the prototype</a> &nbsp;·&nbsp; <a href="docs/design.md">Design</a> &nbsp;·&nbsp; <a href="LICENSE">MIT license</a></p>

Skaldleaf walks each story idea through its format's real industry process, and it keeps the world beneath every story (characters, motives, places, lore) in a self-contained vault of plain files that you own. Stories in different formats can share characters, places, and lore.

The name joins *skald*, the Norse court poet who carried a people's stories, with *leaf*, the page they end up on.

> **Status: early design.** The interactive prototype runs today with invented sample stories. The macOS app is being built in the open; see [docs/design.md](docs/design.md).

<table>
<tr>
<td width="50%"><img src="assets/screenshots/gallery.png" alt="Story gallery: story cards tinted by format, each showing its stage on the route"><br><sub><b>Story gallery.</b> Every idea, tinted by format, with its stage.</sub></td>
<td width="50%"><img src="assets/screenshots/characters.png" alt="A character linked to a library original, shown beneath the surface: wants, why she matters, backstory"><br><sub><b>The world beneath.</b> A linked library character, beneath the surface.</sub></td>
</tr>
<tr>
<td width="50%"><img src="assets/screenshots/draft.png" alt="Fountain draft editor beside a formatted screenplay page, with the current scene highlighted"><br><sub><b>Pages in Fountain.</b> Plain-text draft with a live formatted page.</sub></td>
<td width="50%"><img src="assets/screenshots/universe.png" alt="Universe map on a night chart: three story territories joined by roads to shared characters, places, events, and lore"><br><sub><b>Universes.</b> Shared canon and the stories it travels between.</sub></td>
</tr>
</table>

<sub>All stories shown are invented sample data.</sub>

## What it does

- **Stories as projects.** The home screen is a gallery of story cards. Each project has its own sections: overview, story bible, characters, plotlines, scenes, draft, versions, notes, pipeline, and submissions.
- **A pipeline for each format.** Film and TV, books, and games each get their own eight-stage process, from the first idea to the pitch package.
- **Screenplays in Fountain.** You write pages in [Fountain](https://fountain.io), the plain-text screenplay format, with a live formatted preview. Each scene is tied to its scene card.
- **A shared library.** Characters, plot devices, scenes, and dialogue are reusable objects. When you use one in a story, it stays *linked* to the original, you can *override* single details, or you can *detach* it as a one-off. Detaching asks you to note why.
- **Universes.** Shared canon (characters, places, events, rules) lives on a map that shows which stories each piece appears in.
- **The world beneath.** Every character and scene has two layers: what's on the page, and what lies beneath it, such as motive, backstory, and why the scene matters.
- **Its own vault, laid out your way.** Skaldleaf creates a self-contained vault of Markdown and Fountain files. Before any file is written, you choose its folder layout and where drafts, assets, and exports go. Each story stays compact (a handful of notes, created only when you use them), and the vault opens as-is in [Obsidian](https://obsidian.md). There's no account and no cloud, and you keep every file.
- **Import what you already have.** Bring in Markdown, Fountain, or text files from anywhere. The originals are never moved or changed.

## Try the prototype

Open it [in your browser](https://cored3sign.github.io/skaldleaf/prototype/), or run it locally. It's a single HTML file:

```sh
open prototype/index.html
```

All of its stories, characters, and dialogue are invented sample data. Any view can be linked directly, for example `prototype/index.html#view=universe&theme=night`.

## Brand assets

Logos, the app icon, and the banner are in [assets/brand/](assets/brand/). The lockup, mark, and stacked logo each come in ink and light versions (`-light`, for dark backgrounds).

## Planned stack

Skaldleaf will ship as a downloadable macOS app (`.dmg` on [GitHub Releases](https://github.com/cored3sign/skaldleaf/releases)) that runs offline, with no browser, server, or account. It's built with [Tauri 2](https://tauri.app): a native Mac shell with Rust handling file access scoped to your vault, and an interface written in React and TypeScript, rendered by macOS's built-in WebKit. See [docs/design.md](docs/design.md).

## Contributing

Contributions are welcome. Read [AGENTS.md](AGENTS.md) first. It applies to people and AI coding agents alike, and its main rule is **invented sample data only**.

```sh
npm run prepare        # turn on the privacy git hooks
npm run privacy:scan   # scan your working tree
```

[docs/privacy-guard.md](docs/privacy-guard.md) explains how the hooks and CI keep private writing out of this repository.

## License

[MIT](LICENSE)
