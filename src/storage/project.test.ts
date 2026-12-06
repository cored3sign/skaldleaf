import { describe, expect, it } from "vitest";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { MemoryFs } from "./fs";
import { addNote, loadProject, readVersion, removeItem, saveDraft, saveOverviewSection, saveSection, saveSubmissions, saveVersion, setTask } from "./project";
import { renderSection } from "./sections";
import { listStories } from "./stories";

const L = sampleConfig().layout;
const DIR = "Stories/The Lighthouse Ledger";

async function setup(extra: Record<string, string> = {}) {
  const fs = new MemoryFs({ ...sampleFiles(), ...extra });
  const story = (await listStories(fs, L)).stories.find((s) => s.title === "The Lighthouse Ledger")!;
  return { fs, story };
}

const CHARS =
  "---\nskaldleaf: characters\nstory: The Lighthouse Ledger\n---\n\n" +
  renderSection({ title: "Wren Halloway", meta: { role: "Protagonist" }, page: [{ field: "Who", value: "Harbor clerk" }], beneath: [{ field: "Wound", value: "A late storm warning" }] }) +
  "\n" +
  renderSection({ title: "Inspector Vell", meta: { role: "Antagonist (hidden)", instance_of: "Library/Characters#The Smiling Auditor", overrides: "Age, Look" }, page: [{ field: "Age", value: "Early 30s" }] });

describe("loadProject", () => {
  it("loads an overview-only story with everything empty", async () => {
    const { fs, story } = await setup();
    const p = await loadProject(fs, L, story);
    expect(p).toMatchObject({ synopsis: "", landmarks: [], imported: "", bible: [], characters: [], scenes: [], plotlines: [], notes: [], submissions: [], draft: null, versions: [] });
  });

  it("loads characters with layers and instance meta", async () => {
    const { fs, story } = await setup({ [`${DIR}/Characters.md`]: CHARS });
    const [wren, vell] = (await loadProject(fs, L, story)).characters;
    expect(wren).toMatchObject({ title: "Wren Halloway", role: "Protagonist", page: [{ field: "Who", value: "Harbor clerk" }], beneath: [{ field: "Wound", value: "A late storm warning" }], overrides: [], detached: false, index: 0 });
    expect(vell).toMatchObject({ title: "Inspector Vell", instanceOf: "Library/Characters#The Smiling Auditor", overrides: ["Age", "Look"], detached: false, index: 1 });
  });

  it("throws with the path when a file can't be read", async () => {
    const { fs, story } = await setup({ [`${DIR}/Characters.md`]: CHARS });
    const read = fs.read.bind(fs);
    fs.read = async (rel: string) => (rel.endsWith("Characters.md") ? Promise.reject(new Error("PermissionDenied")) : read(rel));
    await expect(loadProject(fs, L, story)).rejects.toThrow(`${DIR}/Characters.md`);
  });
});

describe("saving a story's files", () => {
  it("saveSection creates the file on first use and appends", async () => {
    const { fs, story } = await setup();
    await saveSection(fs, L, story, "scenes", null, renderSection({ title: "The empty harbor", meta: { act: "1" }, page: [{ field: "What happens", value: "Wren finds the arrival." }], beneath: [{ field: "Beneath", value: "She hesitates." }] }));
    await saveSection(fs, L, story, "scenes", null, renderSection({ title: "Lamp room" }));
    expect(fs.files[`${DIR}/Scenes.md`].startsWith("---\nskaldleaf: scenes\nstory: The Lighthouse Ledger\n---\n")).toBe(true);
    const scenes = (await loadProject(fs, L, story)).scenes;
    expect(scenes.map((s) => s.title)).toEqual(["The empty harbor", "Lamp room"]);
    expect(scenes[0]).toMatchObject({ act: "1", what: "Wren finds the arrival.", beneath: "She hesitates.", detail: "" });
  });

  it("saveSection replaces only that section", async () => {
    const { fs, story } = await setup({ [`${DIR}/Characters.md`]: CHARS });
    await saveSection(fs, L, story, "characters", 0, renderSection({ title: "Wren Halloway", meta: { role: "Protagonist" }, page: [{ field: "Who", value: "Tide clerk" }] }));
    const after = fs.files[`${DIR}/Characters.md`];
    expect(after.slice(after.indexOf("## Inspector Vell"))).toBe(CHARS.slice(CHARS.indexOf("## Inspector Vell")));
    expect((await loadProject(fs, L, story)).characters[0].page).toEqual([{ field: "Who", value: "Tide clerk" }]);
  });

  it("removeItem deletes one section", async () => {
    const { fs, story } = await setup({ [`${DIR}/Characters.md`]: CHARS });
    await removeItem(fs, L, story, "characters", 0);
    expect((await loadProject(fs, L, story)).characters.map((c) => c.title)).toEqual(["Inspector Vell"]);
  });

  it("saveOverviewSection edits the synopsis and landmarks and keeps the rest", async () => {
    const { fs, story } = await setup();
    await saveOverviewSection(fs, story, "Synopsis", "A clerk finds a ship logged too early.");
    await saveOverviewSection(fs, story, "Landmarks", "- A ship logged before it exists\n- The inspector's audit");
    const p = await loadProject(fs, L, story);
    expect(p.synopsis).toBe("A clerk finds a ship logged too early.");
    expect(p.landmarks).toEqual(["A ship logged before it exists", "The inspector's audit"]);
    const text = fs.files[story.path];
    expect(text).toContain("logline: When a by-the-book harbor clerk");
    expect(text.indexOf("## Synopsis")).toBeLessThan(text.indexOf("## Landmarks"));
    expect(text).toContain("## Notes");
  });

  it("loads the imported text", async () => {
    const { fs, story } = await setup();
    fs.files[story.path] += "\n## Imported\n\nOld idea text.\n";
    expect((await loadProject(fs, L, story)).imported).toBe("Old idea text.");
  });

  it("addNote puts the newest note first", async () => {
    const { fs, story } = await setup();
    await addNote(fs, L, story, { where: "Whole project", text: "Rewrite the logline in my own voice." });
    await addNote(fs, L, story, { where: "Scene 2 · Lamp room", text: "Plant the fast clock here." });
    const notes = (await loadProject(fs, L, story)).notes;
    expect(notes.map((n) => n.text)).toEqual(["Plant the fast clock here.", "Rewrite the logline in my own voice."]);
    expect(notes[0].where).toBe("Scene 2 · Lamp room");
    expect(notes[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(fs.files[`${DIR}/Notes.md`]).toContain("## Project notes");
  });

  it("saveSubmissions writes a table and loads it back", async () => {
    const { fs, story } = await setup();
    await addNote(fs, L, story, { where: "Whole project", text: "Keep me." });
    const rows = [{ where: "Harbor Lights Fellowship", type: "Fellowship", status: "submitted", sent: "2026-11-02", deadline: "2026-11-15", response: "", followUp: "2027-01-10" }];
    await saveSubmissions(fs, L, story, rows);
    const p = await loadProject(fs, L, story);
    expect(p.submissions).toEqual(rows);
    expect(p.notes.map((n) => n.text)).toEqual(["Keep me."]);
    expect(fs.files[`${DIR}/Notes.md`]).toContain("| Where | Type | Status | Sent | Deadline | Response | Follow-up |");
  });

  it("saveDraft writes the draft and loads it", async () => {
    const { fs, story } = await setup();
    await saveDraft(fs, L, story, "INT. TIDE OFFICE - DAY\n\nRain.\n");
    expect((await loadProject(fs, L, story)).draft).toBe("INT. TIDE OFFICE - DAY\n\nRain.\n");
  });

  it("saveVersion numbers versions and writes versions.json", async () => {
    const { fs, story } = await setup();
    const v1 = await saveVersion(fs, story, "first", "Opening pages");
    const v2 = await saveVersion(fs, story, "second", "Moved the audit earlier");
    expect([v1.n, v2.n]).toEqual([1, 2]);
    expect(fs.files[".skaldleaf/versions/The Lighthouse Ledger/v2.fountain"]).toBe("second");
    expect((await loadProject(fs, L, story)).versions.map((v) => v.note)).toEqual(["Opening pages", "Moved the audit earlier"]);
    expect(await readVersion(fs, story, 1)).toBe("first");
  });

  it("setTask writes the tasks map without touching other frontmatter", async () => {
    const { fs, story } = await setup();
    const before = fs.files[story.path];
    const s1 = await setTask(fs, story, "logline", "done");
    const s2 = await setTask(fs, s1, "synopsis", "doing");
    expect(s2.tasks).toEqual({ logline: "done", synopsis: "doing" });
    const listed = (await listStories(fs, L)).stories.find((s) => s.key === story.key)!;
    expect(listed.tasks).toEqual({ logline: "done", synopsis: "doing" });
    expect(listed.logline).toBe(story.logline);
    const s3 = await setTask(fs, s2, "logline", "open");
    expect(s3.tasks).toEqual({ synopsis: "doing" });
    expect(fs.files[story.path].split("\n---\n")[1]).toBe(before.split("\n---\n")[1]);
  });
});
