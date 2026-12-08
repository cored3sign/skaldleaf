# Story drawings and the Themes & symbols shelf

Approved in conversation on 2026-12-07 ("built-in is fine", "yeah go for it").

## Why

The story header is a coloured map plate with contour lines. A faint line drawing that hints at the story makes each project feel like its own place. Separately, writers who keep many ideas see the same themes and symbols recur across them, and the Library has nowhere to keep those.

## Story drawings

- About 40 hand-drawn line drawings ship with the app, in one style: stroke only, round caps, a 100 × 100 box.
- Each drawing has a label and a list of keywords. A story gets the drawing whose keywords best match its title (weight 3, and a keyword of five or more letters may sit inside a title word, as "glass" in "Saltglass"), logline (weight 2), and genre and tone (weight 1). Ties go to the drawing listed first.
- No match: film gets the clapperboard, books the open book, games the dice.
- A writer can choose another drawing, or go back to automatic. Only a choice is saved, as `emblem: <id>` in the story's frontmatter. An unknown id is ignored.
- The drawing sits on the right of the project header, in the header's deep tint at low opacity, behind the content, hidden on narrow windows. It is decorative (`aria-hidden`); the picker's buttons carry the labels.

Approaches considered: built-in drawings (chosen: free, offline, nothing leaves the machine, one style); a drawing per story from Claude (unique, but costs a request, varies in quality and sends the logline); the writer's own image as a watermark (only where one exists).

## Themes & symbols shelf

- A fifth Library shelf, `Themes & symbols`, stored as `Library/Themes & symbols.md` like the others.
- Pulling one into a story adds it to the story's project notes, the way a line of dialogue is pulled, and counts as a use.
- Any Library item may carry `seen_in: A, B` (the stories it was drawn from, without linking them). The card then reads "Seen in N stories", so items gathered from across the stories don't read as unused.

## Left to the builder

The exact drawings and keyword lists, the picker's layout, and the header placement at different widths.
