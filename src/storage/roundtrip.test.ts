// Final-review fixes: an edit to one field must never drop what the parser doesn't model (C1),
// and plain list items must never be read as meta (I1).
import { describe, expect, it } from "vitest";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { MemoryFs } from "./fs";
import { readLibrary, saveLibraryItem } from "./library";
import { loadProject, renderCharacter, renderPlotline, renderScene, saveSection, saveSubmissions } from "./project";
import { parseSections, renderSection } from "./sections";
import { listStories } from "./stories";
import { loadUniverses, saveEntry } from "./universes";

const L = sampleConfig().layout;
const DIR = "Stories/The Lighthouse Ledger";
const head = (kind: string) => `---\nskaldleaf: ${kind}\nstory: The Lighthouse Ledger\n---\n\n`;

async function setup(extra: Record<string, string>) {
  const fs = new MemoryFs({ ...sampleFiles(), ...extra });
  const story = (await listStories(fs, L)).stories.find((s) => s.title === "The Lighthouse Ledger")!;
  return { fs, story };
}

describe("editing one field keeps everything else in the section", () => {
  it("keeps a character's notes, bullets and sub-headings when a row changes", async () => {
    const section = "## Odile\n\n- role: Sailor\n\nA sailor.\n\n- likes tea\n- hates rain\n\n### Relationships\n\n- Wren: sister\n\n### On the page\n\n- **Who:** A sailor\n";
    const { fs, story } = await setup({ [`${DIR}/Characters.md`]: head("characters") + section });
    const c = (await loadProject(fs, L, story)).characters[0];
    await saveSection(fs, L, story, "characters", 0, renderCharacter({ ...c, page: [{ field: "Who", value: "A captain" }] }));
    const out = await fs.read(`${DIR}/Characters.md`);
    for (const kept of ["A sailor.", "- likes tea", "- hates rain", "### Relationships", "- Wren: sister", "- role: Sailor"]) expect(out).toContain(kept);
    expect(out).toContain("- **Who:** A captain");
  });

  it("reads rows written as **Field**: and keeps them in their layer", async () => {
    const section = "## Odile\n\n### On the page\n\n- **Who**: a sailor\n\n### Beneath\n\n- **Wants**: the sea\n- **Wound**: a wreck\n";
    const { fs, story } = await setup({ [`${DIR}/Characters.md`]: head("characters") + section });
    const c = (await loadProject(fs, L, story)).characters[0];
    expect(c.page).toEqual([{ field: "Who", value: "a sailor" }]);
    expect(c.beneath.map((r) => r.field)).toEqual(["Wants", "Wound"]);
    await saveSection(fs, L, story, "characters", 0, renderCharacter({ ...c, beneath: [{ field: "Wants", value: "a ship" }, c.beneath[1]] }));
    const again = (await loadProject(fs, L, story)).characters[0];
    expect(again.page).toEqual([{ field: "Who", value: "a sailor" }]);
    expect(again.beneath).toEqual([{ field: "Wants", value: "a ship" }, { field: "Wound", value: "a wreck" }]);
  });

  it("keeps a scene's notes list when the card is saved", async () => {
    const section = "## The wreck\n\n- act: 1\n\nNotes:\n- check tide tables\n\n### On the page\n\n- **What happens:** The ship goes down.\n";
    const { fs, story } = await setup({ [`${DIR}/Scenes.md`]: head("scenes") + section });
    const s = (await loadProject(fs, L, story)).scenes[0];
    await saveSection(fs, L, story, "scenes", 0, renderScene({ ...s, what: "The ship sinks." }));
    const out = await fs.read(`${DIR}/Scenes.md`);
    expect(out).toContain("Notes:");
    expect(out).toContain("- check tide tables");
    expect(out).toContain("- **What happens:** The ship sinks.");
  });

  it("keeps a library item's bullets when it is saved unchanged", async () => {
    const lib = "---\nskaldleaf: library\nkind: Plot devices\n---\n\n## The ledger\n\nA record no one should read.\n\n- hidden in the lamp room\n- written in two hands\n";
    const fs = new MemoryFs({ ...sampleFiles(), "Library/Plot devices.md": lib });
    const item = (await readLibrary(fs, L))[0];
    await saveLibraryItem(fs, L, item.kind, item.index, renderSection({ title: item.title, meta: item.meta, text: item.text, page: item.page, beneath: item.beneath }));
    const out = await fs.read("Library/Plot devices.md");
    expect(out).toContain("- hidden in the lamp room");
    expect(out).toContain("- written in two hands");
  });

  it("keeps a universe entry's unknown kind, bullets and rows when it is saved unchanged", async () => {
    const uni = "---\nskaldleaf: universe\ntitle: The Coast\nstories:\n  - The Lighthouse Ledger\n---\n\n## The Guild\n\n- kind: faction\n- in The Lighthouse Ledger: Runs the harbor\n\nOld and patient.\n\n- founded in the flood year\n\n### On the page\n\n- **Colors:** Grey and gold\n";
    const fs = new MemoryFs({ ...sampleFiles(), "Universes/The Coast.md": uni });
    const u = (await loadUniverses(fs, L))[0];
    const { index, ...entry } = u.entries[0];
    await saveEntry(fs, u, index, entry);
    const out = await fs.read("Universes/The Coast.md");
    for (const kept of ["- kind: faction", "- in The Lighthouse Ledger: Runs the harbor", "Old and patient.", "- founded in the flood year", "- **Colors:** Grey and gold"]) expect(out).toContain(kept);
  });
});

describe("list items are not meta", () => {
  it("reads beats that look like key: value as beats, and keeps both of two same-label beats", async () => {
    const section = "## The letter\n\n- inciting incident: the letter arrives\n- midpoint: the reply\n- midpoint: a second reply\n";
    const { fs, story } = await setup({ [`${DIR}/Plotlines.md`]: head("plotlines") + section });
    const p = (await loadProject(fs, L, story)).plotlines[0];
    expect(p.beats).toEqual(["inciting incident: the letter arrives", "midpoint: the reply", "midpoint: a second reply"]);
    expect(p.meta).toEqual({});
    expect(renderPlotline(p)).toContain("- midpoint: a second reply");
  });

  it("still reads the meta keys Skaldleaf writes", () => {
    const s = parseSections("## A\n\n- role: Lead\n- instance_of: Library/Characters#A\n- in Some Story: Linked\n- act: 2\n").sections[0];
    expect(s.meta).toEqual({ role: "Lead", instance_of: "Library/Characters#A", "in Some Story": "Linked", act: "2" });
  });
});

describe("landmarks written by hand", () => {
  it("reads * and numbered items, and keeps the raw text for editing", async () => {
    const ov = `---\nskaldleaf: story\ntitle: The Lighthouse Ledger\nformat: film\n---\n## Synopsis\n\nA clerk.\n\n## Landmarks\n\nThe big ones:\n\n* The storm\n1. The ledger burns\n`;
    const { fs, story } = await setup({ [`${DIR}/The Lighthouse Ledger.md`]: ov });
    const p = await loadProject(fs, L, story);
    expect(p.landmarks).toEqual(["The storm", "The ledger burns"]);
    expect(p.landmarksText).toBe("The big ones:\n\n* The storm\n1. The ledger burns");
  });
});

describe("submissions written by hand", () => {
  const NOTES = (table: string) => `${head("notes")}## Project notes\n\n## Submissions\n\nFees come out of the travel budget.\n\n${table}\n\nAsk Ivo about the second round.\n`;

  it("maps columns by name, keeps extra columns and the text around the table", async () => {
    const table = "| Where | Fee | Deadline | Status |\n| --- | --- | --- | --- |\n| Harbor Lights Fellowship | $40 | 2026-11-15 | drafting |";
    const { fs, story } = await setup({ [`${DIR}/Notes.md`]: NOTES(table) });
    const [row] = (await loadProject(fs, L, story)).submissions;
    expect(row).toMatchObject({ where: "Harbor Lights Fellowship", deadline: "2026-11-15", status: "drafting", type: "" });
    await saveSubmissions(fs, L, story, [{ ...row, status: "submitted" }]);
    const out = fs.files[`${DIR}/Notes.md`];
    expect(out).toContain("Fees come out of the travel budget.");
    expect(out).toContain("Ask Ivo about the second round.");
    expect(out).toContain("| Harbor Lights Fellowship | $40 | 2026-11-15 | submitted |");
    const again = (await loadProject(fs, L, story)).submissions[0];
    expect(again).toMatchObject({ where: "Harbor Lights Fellowship", deadline: "2026-11-15", status: "submitted" });
  });

  it("reads a table written without the outer pipes", async () => {
    const table = "Where | Status | Deadline\n--- | --- | ---\nSaltwater Lab | submitted | 2026-12-01";
    const { fs, story } = await setup({ [`${DIR}/Notes.md`]: NOTES(table) });
    expect((await loadProject(fs, L, story)).submissions).toEqual([expect.objectContaining({ where: "Saltwater Lab", status: "submitted", deadline: "2026-12-01" })]);
  });
});
