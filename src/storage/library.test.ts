import { describe, expect, it } from "vitest";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { MemoryFs } from "./fs";
import { clearOverride, detach, loadLibrary, overrideField, pullIntoStory, readLibrary, resolveInstance } from "./library";
import { loadProject } from "./project";
import { listStories } from "./stories";

const L = sampleConfig().layout;
const DIR = "Stories/The Lighthouse Ledger";
const LIB = `---
skaldleaf: library
kind: Characters
---
## The Smiling Auditor
- role: Antagonist

A pleasant official who treats every person as a line item.

### On the page

- **Age:** Late 40s
- **Look:** Pressed coat, always somehow dry
- **Voice:** Turns every question into a form

### Beneath

- **Wants:** A clean closure report
`;
const CHARS = `---
skaldleaf: characters
story: The Lighthouse Ledger
---
## Inspector Vell
- role: Antagonist (hidden)
- instance_of: Library/Characters#The Smiling Auditor
- overrides: Age

### On the page

- **Age:** Early 30s
- **Look:** (old copy)
`;

async function setup(extra: Record<string, string> = {}) {
  const fs = new MemoryFs({ ...sampleFiles(), "Library/Characters.md": LIB, [`${DIR}/Characters.md`]: CHARS, ...extra });
  const stories = (await listStories(fs, L)).stories;
  const story = stories.find((s) => s.title === "The Lighthouse Ledger")!;
  const vell = async () => (await loadProject(fs, L, story)).characters[0];
  return { fs, stories, story, vell };
}
const rows = (r: { field: string; value: string }[]) => Object.fromEntries(r.map((x) => [x.field, x.value]));

describe("library", () => {
  it("reads library items with usage across stories", async () => {
    const { fs, stories } = await setup({ "Library/Dialogue.md": "---\nskaldleaf: library\nkind: Dialogue\n---\n## It isn't wrong\n\n“It isn't wrong. It's early.”\n" });
    const lib = await loadLibrary(fs, L, stories);
    expect(lib.map((i) => [i.kind, i.title, i.usedIn])).toEqual([
      ["Characters", "The Smiling Auditor", ["The Lighthouse Ledger"]],
      ["Dialogue", "It isn't wrong", []],
    ]);
    expect(lib[0].text).toBe("A pleasant official who treats every person as a line item.");
  });

  it("linked instance shows library values", async () => {
    const { fs, vell } = await setup({ [`${DIR}/Characters.md`]: CHARS.replace("- overrides: Age\n", "") });
    const r = resolveInstance(await vell(), await readLibrary(fs, L));
    expect(r.state).toBe("linked");
    expect(rows(r.rows.page)).toEqual({ Age: "Late 40s", Look: "Pressed coat, always somehow dry", Voice: "Turns every question into a form" });
    expect(rows(r.rows.beneath)).toEqual({ Wants: "A clean closure report" });
    expect(r.original?.title).toBe("The Smiling Auditor");
  });

  it("override keeps its own value when the library changes", async () => {
    const { fs, vell } = await setup();
    fs.files["Library/Characters.md"] = LIB.replace("Late 40s", "Fifties").replace("Pressed coat", "Grey coat");
    const r = resolveInstance(await vell(), await readLibrary(fs, L));
    expect(r.state).toBe("overridden");
    expect(rows(r.rows.page)).toMatchObject({ Age: "Early 30s", Look: "Grey coat, always somehow dry" });
    expect([...r.overridden]).toEqual(["age"]);
  });

  it("overrideField copies the current value in; clearOverride hands it back", async () => {
    const { fs, story, vell } = await setup();
    const lib = await readLibrary(fs, L);
    await overrideField(fs, L, story, await vell(), lib, "Voice", "Speaks only in questions");
    let r = resolveInstance(await vell(), lib);
    expect(rows(r.rows.page).Voice).toBe("Speaks only in questions");
    expect(fs.files[`${DIR}/Characters.md`]).toContain("- overrides: Age, Voice\n");
    await clearOverride(fs, L, story, await vell(), lib, "Age");
    r = resolveInstance(await vell(), lib);
    expect(rows(r.rows.page).Age).toBe("Late 40s");
    expect(fs.files[`${DIR}/Characters.md`]).toContain("- overrides: Voice\n");
  });

  it("detached copy freezes rows and records the note", async () => {
    const { fs, story, vell } = await setup();
    await detach(fs, L, story, await vell(), await readLibrary(fs, L), "She grew up in the lighthouse town.");
    fs.files["Library/Characters.md"] = LIB.replace("Pressed coat", "Grey coat");
    const r = resolveInstance(await vell(), await readLibrary(fs, L));
    expect(r.state).toBe("detached");
    expect(rows(r.rows.page)).toEqual({ Age: "Early 30s", Look: "Pressed coat, always somehow dry", Voice: "Turns every question into a form" });
    expect(rows(r.rows.beneath)).toEqual({ Wants: "A clean closure report" });
    const file = fs.files[`${DIR}/Characters.md`];
    expect(file).toContain("- instance_of: Library/Characters#The Smiling Auditor\n");
    expect(file).toContain("- detached: true\n- detach_note: She grew up in the lighthouse town.\n");
    expect(fs.files[`${DIR}/Notes.md`]).toMatch(/- \*\*Detached: Inspector Vell\*\* \(\d{4}-\d\d-\d\d\): She grew up in the lighthouse town\./);
  });

  it("missing original shows own rows and state missing", async () => {
    const { fs, vell } = await setup({ "Library/Characters.md": LIB.replace("The Smiling Auditor", "Someone Else") });
    const r = resolveInstance(await vell(), await readLibrary(fs, L));
    expect(r.state).toBe("missing");
    expect(rows(r.rows.page)).toEqual({ Age: "Early 30s", Look: "(old copy)" });
  });

  it("a character of the story's own is state own", async () => {
    const { fs, vell } = await setup({ [`${DIR}/Characters.md`]: "## Wren\n\n### On the page\n\n- **Who:** Clerk\n" });
    expect(resolveInstance(await vell(), await readLibrary(fs, L)).state).toBe("own");
  });

  it("pull adds an instance section to the story", async () => {
    const { fs, stories } = await setup();
    const salt = stories.find((s) => s.title === "Saltglass")!;
    const [auditor] = await readLibrary(fs, L);
    await pullIntoStory(fs, L, auditor, salt);
    const file = fs.files["Stories/Saltglass/Characters.md"];
    expect(file).toMatch(/^---\nskaldleaf: characters\nstory: Saltglass\n---\n/);
    expect(file).toContain("## The Smiling Auditor\n\n- role: Antagonist\n- instance_of: Library/Characters#The Smiling Auditor\n");
    expect((await loadLibrary(fs, L, (await listStories(fs, L)).stories))[0].usedIn).toEqual(["Saltglass", "The Lighthouse Ledger"]);
  });

  it("pulls plot devices into plotlines and dialogue into project notes", async () => {
    const { fs, stories } = await setup({
      "Library/Plot devices.md": "---\nskaldleaf: library\nkind: Plot devices\n---\n## The Premature Record\n\nEvidence of an event that hasn't happened yet.\n",
      "Library/Dialogue.md": "---\nskaldleaf: library\nkind: Dialogue\n---\n## Early\n\n“It isn't wrong. It's early.”\n",
    });
    const salt = stories.find((s) => s.title === "Saltglass")!;
    const lib = await readLibrary(fs, L);
    await pullIntoStory(fs, L, lib.find((i) => i.kind === "Plot devices")!, salt);
    await pullIntoStory(fs, L, lib.find((i) => i.kind === "Dialogue")!, salt);
    expect(fs.files["Stories/Saltglass/Plotlines.md"]).toContain("## The Premature Record\n\n- instance_of: Library/Plot devices#The Premature Record\n\nEvidence of an event that hasn't happened yet.\n");
    expect(fs.files["Stories/Saltglass/Notes.md"]).toMatch(/- \*\*From the library: Early\*\* \(\d{4}-\d\d-\d\d\): “It isn't wrong\. It's early\.”/);
    const usage = await loadLibrary(fs, L, (await listStories(fs, L)).stories);
    expect(usage.find((i) => i.kind === "Dialogue")!.usedIn).toEqual(["Saltglass"]);
  });

  it("keeps themes and symbols, pulled into project notes and counted as a use", async () => {
    const { fs, stories } = await setup({
      "Library/Themes & symbols.md": "---\nskaldleaf: library\nkind: Themes & symbols\n---\n## The record that lies\n\n- seen_in: Saltglass, The Lighthouse Ledger\n\nA written record that can't be trusted.\n",
    });
    const salt = stories.find((s) => s.title === "Saltglass")!;
    const theme = (await readLibrary(fs, L)).find((i) => i.kind === "Themes & symbols")!;
    expect(theme).toMatchObject({ kind: "Themes & symbols", title: "The record that lies", seenIn: ["Saltglass", "The Lighthouse Ledger"] });
    await pullIntoStory(fs, L, theme, salt);
    expect(fs.files["Stories/Saltglass/Notes.md"]).toMatch(/- \*\*From the library: The record that lies\*\* \(\d{4}-\d\d-\d\d\): A written record that can't be trusted\./);
    const usage = await loadLibrary(fs, L, (await listStories(fs, L)).stories);
    expect(usage.find((i) => i.kind === "Themes & symbols")!.usedIn).toEqual(["Saltglass"]);
  });

  it("an item without seen_in has an empty list", async () => {
    const { fs } = await setup({ "Library/Dialogue.md": "---\nskaldleaf: library\nkind: Dialogue\n---\n## Early\n\nIt's early.\n" });
    expect((await readLibrary(fs, L)).find((i) => i.title === "Early")!.seenIn).toEqual([]);
  });
});
