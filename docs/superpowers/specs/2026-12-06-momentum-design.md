# Momentum: celebrating progress and pointing at the next win

Status: design, awaiting approval. Builds on `docs/design.md` (the main spec) and the Story Atlas look.

## Why

Creative work is hard, finishing is harder, and the outward steps (applying for a grant, sending a draft to a studio or an agent) are the hardest of all. Most of a writer's progress is small and invisible: a logline rewritten, three pages, a character named. Nothing marks it, so it doesn't feel like progress, and the big steps feel too far away to start.

Skaldleaf should make progress visible and make it feel good. It should notice what you've done, celebrate wins at every size, show small steps adding up, and point at the story you could move forward soonest. The aim is that writers feel positive about being productive, set goals, and meet them.

The person who asked for this put it as: celebrate success and wins, and show that incremental progress is progress all the same.

## Goals

1. **Celebrate wins in proportion.** Small wins get a small, quick touch; finishing a stage gets a real moment; sending work out gets the biggest celebration.
2. **Make incremental progress visible.** Progress reads as distance covered ("37 steps since September"), not distance left ("12% done"). A weekly summary turns many small moves into something you can see.
3. **Point at what's within reach.** The gallery shows the stories closest to their next milestone, and what the next step is.
4. **Notice work for the writer.** Skaldleaf reads the vault and suggests guide tasks that look done, so imported or hand-written work isn't stuck at zero. It credits work done in other apps.
5. **Support goals.** Milestone goals ("finish stage 3 by March") and deadline goals (taken from the Submissions table). Habit goals ("3 pages a week") are optional.
6. **Nudge at the finish line.** When a story is nearly done with a stage or a goal, say so warmly: "Almost there!" with the exact next step.
7. **Show percentages for completionists.** Every card shows how complete its current stage and the whole project are.
8. **Help decide which ideas to push.** Show how pitch-ready each story is, hold a rating of each idea's promise, and offer an optional second opinion from Claude.
9. **Make the scary steps smaller.** A deadline or a send-out step is shown as a short list of next moves, each small enough for one sitting.

## Anti-goals

These would make the feature a failure even if it worked:

- **No guilt.** No streaks that break, no red overdue counts, no "you haven't written in 12 days". A missed week is simply not counted. Coming back after a month is a welcome, not a scolding.
- **No nagging.** Nothing interrupts writing. No system notifications in this version.
- **No fake progress.** Skaldleaf never ticks a task by itself; it suggests, and the writer confirms. Celebrations follow real events only.
- **No outcome-shaming.** A rejection is logged as a step taken. The send is the win, not the yes.
- **No AI or network unless the writer asks.** Everything is computed locally from the vault. The one exception is the second opinion, which is off by default, needs the writer's own Claude API key, and sends one story's overview only when the writer clicks and confirms.
- **No verdicts dressed as facts.** A promise rating is feedback, not a forecast. Nobody can predict funding, and the copy never pretends to.

## Non-goals (this version)

- Social features, sharing or leaderboards.
- macOS notifications or reminders outside the app.
- Rewards that cost or unlock anything; rewards are recognition and delight.
- Gathering scattered notes into a story (a separate design).

## Approaches considered

1. **A progress log kept in the vault (chosen).** One Markdown file the app appends wins to, plus a comparison on vault open that credits work done in other apps. History travels with the vault, opens in Obsidian, and survives a new machine. Cost: one more file in the vault, written often.
2. **The same log kept in app storage.** The vault stays untouched, but history is tied to one machine, invisible in other tools, and lost on reinstall.
3. **No history; compute from the files each time.** The easiest to build, and "Within reach" and task suggestions still work, but there is no weekly summary, no "steps since", and nothing to celebrate after the fact. Rejected because it undercuts the incremental-progress goal.

The person chose approach 1. It matches principle 5 (the vault is home).

For judging ideas, three options were weighed: rules only (private, but blind to whether an idea is fresh or clichéd), an opt-in second opinion from Claude (real judgment, but text leaves the machine on request), and a one-time assessment of the requester's own stories by Claude in a working session, stored in the vault. The person asked for all three: the rules and the opt-in second opinion ship in the app, and the one-time assessment is done outside the app and stored in the format below.

## Decided

### The logbook

- A new layout kind, `logbook`, defaulting to `Logbook.md` at the vault root in both presets (`byStory` and `byType`) and editable on the setup screen like the other paths. Created on the first win.
- Plain Markdown, newest week first, one line per win, readable by hand:

```markdown
---
skaldleaf: logbook
---

## Week of 2026-11-30

- 2026-12-04 · The Lighthouse Ledger · Stage done: Characters & theme
- 2026-12-03 · Saltglass · 6 new draft pages (written outside Skaldleaf)
- 2026-12-02 · Saltglass · Sent: Harbor Lights Fellowship
- 2026-12-01 · Lanternfall · Task done: Write the logline
```

- Each line is one **step**. "Steps since you started" counts lines.
- The writer may edit or delete lines; Skaldleaf re-reads the file and never rewrites lines it didn't just add.

### What counts as a win, and its size

| Size | Events | Celebration |
| --- | --- | --- |
| Small | task ticked done; character, scene card, plotline or library item added; a writing session's pages or words | the route line nudges forward and a short toast; the gallery card's route glints next time it's shown |
| Medium | all of a stage's tasks done; stage marked surveyed; a draft reaching its last page (Fountain `THE END`/`FADE OUT.` or the format's equivalent); a version saved after a rewrite | a stamp on the project header's route (reusing the existing `stamp` motion), with a line naming what was finished and what it opens up |
| Big | a submission's status set to sent; any response logged, accepted or not | the largest moment: the route runs off the map's edge toward the horizon, with copy that celebrates sending |

Calm mode and reduced motion keep the toast and the log line but drop the animation.

### Credit for work done elsewhere

- On vault open, Skaldleaf compares each story's current files with a snapshot taken at the last close: draft word and page count, number of characters, scenes and plotlines, whether synopsis and logline are filled, task states.
- Positive differences become log lines marked "(written outside Skaldleaf)" and appear in a welcome panel: "Since you were last here: 6 new pages in Saltglass, 2 new scene cards in Lanternfall."
- The snapshot is a cache, so it lives in app storage, keyed by vault path, not in the vault. Losing it costs one session of outside credit, nothing more.
- Decreases are ignored. Cutting pages is not a loss.

### Suggested tasks (evidence)

- Each guide task may have an evidence check that reads the story's files, for example: logline field filled; synopsis of at least 150 words; genre and comps filled; at least two named characters; character rows for want and need; at least 20 scene cards; a draft with a title page; a draft reaching its last page; at least one submission row.
- A task with evidence and no tick shows "Looks done: confirm?" in the Guide and counts toward "Within reach" as a suggestion. One click ticks it, and that tick is a logged win.
- Checks never tick anything by themselves. Tasks with no possible check (for example, "Let the draft rest") have none.

### Within reach

- A shelf at the top of the gallery, above the filters, showing up to three stories, each with its next step and how close it is: "Lanternfall: 2 tasks from finishing Concept", or "Saltglass: Harbor Lights Fellowship closes in 9 days".
- Ranking: a deadline within 14 days comes first, nearest first. Then stories ordered by fewest remaining tasks in their current stage, counting suggested tasks as done. Ties go to the story touched most recently.
- Stories with nothing ticked and nothing suggested don't appear; the shelf is about momentum, not the backlog. If no story qualifies, the shelf shows one welcoming line instead.

### This week on the map

- A compact panel on the gallery, near the shelf: this week's steps by kind (words, tasks, cards, sends), the stages stamped this week, and "N steps since you started".
- Weeks start on Monday. An empty week shows the total steps so far and an invitation, never a zero-count scold.

### Goals

- **Milestone goal:** per story, "finish stage N", with an optional date. Stored in the story overview frontmatter as `goal: { stage: 3, by: 2027-03-01 }`. Shown on the project header beside the route, and as progress toward it on the card.
- **Deadline goal:** every Submissions row with a future deadline and a status that isn't sent. No extra setup. Shown with a countdown and the next three unfinished tasks from the current stage and the format's send-out stages, as small steps.
- **Habit goal (optional):** per vault, "N pages (or words) a week", set in Tweaks. Shown as "this week: 2 of 3 pages". No streak count; past weeks are not shown as missed.
- Meeting a goal is a medium win (a big one if it's a deadline that ends in a send).

### Almost there

- Shown when the current stage has one or two tasks left, or a milestone goal is at least 80% done.
- The copy names the exact next step: "Almost there! 1 task left in Outline: draft a chapter outline." If the remaining tasks are only suggested ("Looks done"), it says "Almost there! Confirm 1 task to finish Outline."
- It appears on the gallery card, at the top of the Within reach shelf, and in the project header. A story shows at most one nudge at a time.
- When a stage's tasks are all done but the stage isn't marked surveyed, the nudge becomes "Stage done! Mark it surveyed?".

### Percentages

- Each gallery card shows two numbers: the current stage ("Stage 3 · 80%") and the whole project ("Project 34%"). Both count confirmed tasks only.
- The project header shows the same two numbers beside the route.
- An imported idea with nothing confirmed keeps its "Imported idea" label. If tasks look done, the card adds "3 tasks look done".

### Idea strength

Three parts, from always-on to opt-in:

1. **Pitch readiness (rules, always on).** A local checklist of what a funder, lab, agent or studio expects to see, per format: a logline of 15 to 45 words; a synopsis of at least 150 words; genre and tone; at least two comps; named characters with a want; for film, a draft in the expected page range for its form; for every format, at least one submission target. Shown on the Overview as "Pitch-ready: 4 of 7", listing what's missing as next steps. It measures readiness, never quality, and says so.
2. **Promise rating (stored).** Story frontmatter gains `promise` (`push`, `develop` or `backburner`), `promise_by` (who rated it: the writer, or Claude) and `promise_on` (a date). The longer reasoning lives in the overview's Notes section as an *AI-suggested:* paragraph headed "Assessment" when it came from Claude. The card shows a small badge for `push` and `backburner`. The gallery gains a "Worth pushing" filter. The writer can set or change the rating on the Overview, and their choice replaces Claude's.
3. **Second opinion (opt-in).** Off by default. In Tweaks, the writer turns it on and pastes their own Claude API key, which is kept in the macOS Keychain, never in the vault or app settings. On a story's Overview, "Ask for a second opinion" first shows exactly what will be sent (title, format, form, logline, genre, tone, comps and synopsis) and sends nothing until the writer confirms. The request goes from the app's Rust side to the Claude API. The answer is structured: a promise rating; strengths; risks, including where the idea leans on familiar or clichéd ground; who might back it (grants and labs, crowdfunding, agents, studios or publishers); and one next step. Skaldleaf writes it into Notes as an *AI-suggested:* assessment with the date, and asks before changing the stored rating.

**How promise affects ranking.** Within reach still ranks by closeness first. Between stories equally close, `push` comes before unrated, and unrated before `develop`. `backburner` stories leave the shelf unless a deadline is within 14 days. Nothing is hidden from the gallery.

### Voice

- Celebrate the act, specifically: "Sent. Harbor Lights has Saltglass now." Not "Great job!"
- Name what's next as an invitation, not a duty: "Next: write the one-sheet. About an hour."
- Never count absence. The return panel lists what's new; if nothing is, it says "Welcome back" and shows the shelf.

### Privacy and the public repo

- All computation is local; the logbook is a plain file in the user's vault. The second opinion is the only network call, and only on a confirmed click.
- The API key lives in the Keychain. It is never logged, written to the vault, or shown again after it's saved.
- The sample vault gains an invented logbook so the shelf, the panel and the welcome can be shown and tested.

## Calls made while checking the design

These came up when the design was read as a builder would. Each is the designer's call, not the requester's; flag any that's wrong.

- **No flood on first open.** With no snapshot yet (a new vault, or an existing vault the first time this ships), Skaldleaf takes a baseline and credits nothing. Imported stories don't produce a wall of log lines.
- **When snapshots are taken:** right after the comparison on vault open, and again on close. If the app crashed, the next open compares with the snapshot from the last open.
- **A writing session's win:** one log line per story when the writer leaves the Draft, switches vault or quits, if at least 50 words were added since the draft was opened. Pages are estimated with the existing page counter.
- **Draft completion is film-only for now.** Fountain is the only draft the app reads. Books and games mark their draft done by ticking the guide task.
- **What "sent" means:** a Submissions status of sent, submitted, accepted, rejected, declined or passed, case-insensitive. A row changing from any other status to one of these is the big win. Later changes to accepted, rejected, declined or passed are logged as responses (a small win, with warmer copy for accepted).
- **Deadline goals ignore rows already sent** and rows whose deadline has passed. A passed deadline is never shown as missed.
- **"Touched most recently"** means the newest logbook line for that story, falling back to the overview file's modified time.
- **Finished stories leave the shelf.** A story at stage 8 with all its tasks done no longer appears in Within reach.
- **The habit unit** is pages or words, chosen with the goal.

## Left to the builder

- The exact wording of each pitch-readiness check per format, as long as the list stays short (five to eight items).
- The prompt for the second opinion, as long as it asks for the structured fields above and tells the model to be candid about weak and clichéd ideas.

- Exact evidence thresholds per task, as long as each is conservative (prefer missing a done task to suggesting an undone one).
- Animation details within the Story Atlas look and the existing motion helpers.
- How the snapshot is stored and diffed.
- Where the goal controls live in the project header and Overview.
- Layout of the shelf and the weekly panel on narrow windows.
