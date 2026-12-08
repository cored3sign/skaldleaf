// Invented sample data only (AGENTS.md §1). The same sample world as the prototype.
import { PRESETS, type VaultConfig } from "../storage/layout";

export const sampleConfig = (): VaultConfig => ({ skaldleaf: 1, name: "Harbor Stories", layout: PRESETS.byStory, createdWith: "0.1.0" });

const story = (title: string, format: string, form: string, stage: number, logline: string) =>
  `---\nskaldleaf: story\ntitle: ${title}\nformat: ${format}\nform: ${form}\nstage: ${stage}\nlogline: ${logline}\ncreated: 2026-12-05\n---\n## Synopsis\n\n## Notes\n`;

export function sampleFiles(): Record<string, string> {
  return {
    ".skaldleaf/vault.json": JSON.stringify(sampleConfig(), null, 2),
    "Stories/The Lighthouse Ledger/The Lighthouse Ledger.md": story("The Lighthouse Ledger", "film", "Feature film", 2, "When a by-the-book harbor clerk finds a ship logged as arrived hours before it exists, she has one night to decide whether to correct the record or sail out to meet it."),
    "Stories/Saltglass/Saltglass.md": story("Saltglass", "film", "TV pilot", 3, "Two rival glassblowers in a fading harbor town are forced to share a single furnace for one long winter."),
    "Stories/Lanternfall/Lanternfall.md": story("Lanternfall", "game", "Narrative adventure", 1, "Guide the last lamplighter through a darkened city where every lamp you relight restores someone's lost memory."),
  };
}

const LEDGER = "Stories/The Lighthouse Ledger";
const front = (kind: string, story: string) => `---\nskaldleaf: ${kind}\nstory: ${story}\n---\n`;

/** The whole invented harbor world: every view has something to show. */
export function sampleWorld(): Record<string, string> {
  const files = sampleFiles();
  files[`${LEDGER}/The Lighthouse Ledger.md`] = files[`${LEDGER}/The Lighthouse Ledger.md`]
    .replace("created:", "genre: Mystery drama with a quiet supernatural edge\ntone: Warm, then uneasy\ncomps: Local Hero meets The Others\ntasks:\n  logline: done\n  title: done\n  synopsis: doing\ncreated:")
    .replace(
      "## Synopsis\n\n## Notes\n",
      `## Synopsis

Wren Halloway keeps the harbor's arrivals ledger and has never logged a ship that wasn't there. One night the ledger shows the *Marisol* docked at 2:10, hours before any ship could reach the breakwater. While an inspector arrives to close the lighthouse for good, Wren has until the morning tide to decide whether to correct the record or row out and meet whatever is coming.

## Landmarks

- A ship logged before it exists
- Night watches in the lamp room
- Card games in the tide office
- The inspector's audit
- The breakwater crossing
- The ship arrives

## Notes
`,
    );
  Object.assign(files, {
    [`${LEDGER}/Bible.md`]: `${front("bible", "The Lighthouse Ledger")}
## Theme

What do you owe the record, and what do you owe what's actually in front of you?

## World

A harbor town where the lighthouse still runs on a keeper and a ledger. The ledger has never been wrong, which is exactly what frightens everyone.

## History of choices

*AI-suggested:* The inspector started as a man; making her a mirror of Wren sharpened the audit scenes.
`,
    [`${LEDGER}/Characters.md`]: `${front("characters", "The Lighthouse Ledger")}
## Wren Halloway
- role: Protagonist

### On the page

- **Who:** Late-30s harbor clerk who checks tide tables for a living
- **In public:** Precise, polite, nearly invisible
- **Wants:** One error she can prove isn't hers

### Beneath

- **Truth she misses:** She trusts the record more than her own eyes
- **Wound:** A storm warning she signed off on, years ago, that came too late

## Keeper Abel Strand
- role: Mentor

### On the page

- **Line:** "The ledger isn't wrong. It's early."

### Beneath

- **Backstory:**

## Inspector Vell
- role: Antagonist (hidden)
- instance_of: Library/Characters#The Smiling Auditor
- overrides: Age

### On the page

- **Age:** Early 30s
`,
    [`${LEDGER}/Scenes.md`]: `${front("scenes", "The Lighthouse Ledger")}
## The early entry
- slug: INT. TIDE OFFICE - NIGHT
- act: 1

### On the page

- **What happens:** Wren finds the Marisol logged as docked at 2:10.
- **Background detail:** Rain on the windows; the ledger lamp flickers.

### Beneath

- **Beneath:** The first time she doubts the record instead of herself.

## The audit begins
- slug: INT. LAMP ROOM - DAY
- act: 1

### On the page

- **What happens:** Inspector Vell arrives with a closure order.

### Beneath

- **Beneath:** Two keepers of records, one warm and one cold.

## The breakwater crossing
- slug: EXT. BREAKWATER - NIGHT
- act: 2

### On the page

- **What happens:** Wren borrows Dov's ferry and rows past the breakwater.
`,
    [`${LEDGER}/Plotlines.md`]: `${front("plotlines", "The Lighthouse Ledger")}
## The ledger mystery

The A story: a ship recorded before it exists.

- The early entry
- Abel's warning
- The second entry
- The crossing
- The arrival

## The audit

- Vell arrives
- The closure order
- The ledger subpoenaed
`,
    [`${LEDGER}/Notes.md`]: `${front("notes", "The Lighthouse Ledger")}
## Project notes

- **Characters** (2026-12-04): Abel needs one scene where he's wrong.
- **Whole project** (2026-12-02): Keep the supernatural edge quiet until the last ten pages.

## Submissions

| Where | Type | Status | Sent | Deadline | Response | Follow-up |
| --- | --- | --- | --- | --- | --- | --- |
| Harbor Film Lab | Lab | Planning |  | 2027-03-01 |  |  |
`,
    [`${LEDGER}/The Lighthouse Ledger.fountain`]: `Title: The Lighthouse Ledger
Author: Sample

INT. TIDE OFFICE - NIGHT

Rain on the windows. WREN HALLOWAY (30s) runs a finger down the arrivals ledger.

WREN
That can't be right.

ABEL (O.S.)
It isn't wrong. It's early.

INT. LAMP ROOM - DAY

INSPECTOR VELL climbs the last stair, dry despite the weather.

VELL
I'm here about the ledger.

EXT. BREAKWATER - NIGHT

A small ferry pushes past the last light.
`,
    "Library/Characters.md": `---\nskaldleaf: library\nkind: Characters\n---\n## The Smiling Auditor
- role: Antagonist

A pleasant official who treats every person as a line item.

### On the page

- **Age:** Late 40s
- **Look:** Pressed coat, always somehow dry
- **Voice:** Turns every question into a form

### Beneath

- **Wants:** A clean closure report and a promotion inland

## The Quiet Keeper

Patient, cryptic, guards a secret out of love.
`,
    "Library/Plot devices.md": `---\nskaldleaf: library\nkind: Plot devices\n---\n## The Premature Record\n\nEvidence of an event that hasn't happened yet.\n\n## The Ticking Deadline\n\nA clock that forces choices.\n`,
    "Library/Themes & symbols.md": `---\nskaldleaf: library\nkind: Themes & symbols\n---\n## The record that lies\n\n- seen_in: Saltglass, The Lighthouse Ledger\n\nA written record that can't be trusted, and the person who has to decide whether to correct it.\n\n## Light kept burning\n\n- seen_in: Lanternfall, The Lighthouse Ledger\n\nA light someone tends for people who may never come back.\n`,
    "Library/Scenes.md": `---\nskaldleaf: library\nkind: Scenes\n---\n## The Empty Harbor\n\nA character searches for something the record insists is there.\n`,
    "Library/Dialogue.md": `---\nskaldleaf: library\nkind: Dialogue\n---\n## It's early\n\n"It isn't wrong. It's early."\n`,
    "Universes/The Lamplit Coast.md": `---
skaldleaf: universe
title: The Lamplit Coast
stories:
  - The Lighthouse Ledger
  - Saltglass
  - Lanternfall
---
A what-if universe for the sample stories.

## The Tidewarden
- kind: character
- in The Lighthouse Ledger: Linked · cameo
- in Lanternfall: Linked · guide

Keeps an almanac of every storm ever forecast. In each story she appears at a different age.

## The Long Dark
- kind: event
- in Lanternfall: Inciting incident
- in Saltglass: Remembered

The night every lamp on the coast went out, remembered differently in each story.

## Maps remember
- kind: lore
- in The Lighthouse Ledger: Linked
- in Saltglass: Linked

A place drawn with care can never be entirely lost.
`,
  });
  files["Logbook.md"] = `---
skaldleaf: logbook
---

## Week of 2026-11-30

- 2026-12-04 · The Lighthouse Ledger · Stage done: Characters & theme
- 2026-12-03 · Saltglass · 6 new draft pages (written outside Skaldleaf)
- 2026-12-02 · Saltglass · Sent: Harbor Lights Fellowship
- 2026-12-01 · Lanternfall · Task done: Write the high concept

## Week of 2026-11-23

- 2026-11-27 · The Lighthouse Ledger · New character: Abel
- 2026-11-25 · The Lighthouse Ledger · 340 new words
- 2026-11-24 · Lanternfall · New scene card: The first lamp
`;
  return files;
}
