import { describe, expect, it } from "vitest";
import { PRESETS, previewTree, resolvePath, validateLayout, type Layout } from "./layout";

const by = (patch: Partial<Layout>): Layout => ({ ...PRESETS.byStory, ...patch });

describe("layout templates", () => {
  it("presets are valid", () => {
    expect(validateLayout(PRESETS.byStory)).toEqual([]);
    expect(validateLayout(PRESETS.byType)).toEqual([]);
  });

  it("resolves preset paths", () => {
    expect(resolvePath(PRESETS.byStory, "overview", { story: "Tin Crown" })).toBe("Stories/Tin Crown/Tin Crown.md");
    expect(resolvePath(PRESETS.byType, "draft", { story: "Tin Crown" })).toBe("Scripts/Tin Crown.fountain");
    expect(resolvePath(PRESETS.byStory, "assets", { story: "Tin Crown" })).toBe("Stories/Tin Crown/Assets/");
    expect(resolvePath(PRESETS.byStory, "universe", { universe: "Weather Bureau" })).toBe("Universes/Weather Bureau.md");
    expect(resolvePath(PRESETS.byStory, "library", {})).toBe("Library/");
  });

  it("resolvePath refuses a missing variable", () => {
    expect(() => resolvePath(PRESETS.byStory, "overview", {})).toThrow();
  });

  it("validateLayout flags unsafe and colliding patterns", () => {
    expect(validateLayout(by({ characters: "../Characters.md" }))).toEqual([{ kind: "characters", message: "must stay inside the vault" }]);
    expect(validateLayout(by({ characters: "/tmp/Characters.md" }))).toEqual([{ kind: "characters", message: "must stay inside the vault" }]);
    expect(validateLayout(by({ scenes: "Scenes.md" }))).toEqual([{ kind: "scenes", message: "needs {story}" }]);
    expect(validateLayout(by({ universe: "Universes/All.md" }))).toEqual([{ kind: "universe", message: "needs {universe}" }]);
    expect(validateLayout(by({ assets: "Stories/{story}/Assets" }))).toEqual([{ kind: "assets", message: "folders must end with /" }]);
    expect(validateLayout(by({ notes: "Stories/{story}/Notes.txt" }))).toEqual([{ kind: "notes", message: "must end with .md" }]);
    expect(validateLayout(by({ draft: "Stories/{story}/{story}.md" }))).toEqual([{ kind: "draft", message: "must end with .fountain" }]);
    expect(validateLayout(by({ notes: ".skaldleaf/{story}.md" }))).toEqual([{ kind: "notes", message: "uses a reserved folder" }]);
    expect(validateLayout(by({ bible: ".obsidian/{story}.md" }))).toEqual([{ kind: "bible", message: "uses a reserved folder" }]);
    expect(validateLayout(by({ bible: PRESETS.byStory.overview }))).toEqual([{ kind: "bible", message: "same file as Story overview" }]);
  });

  it("validateLayout flags reserved, hidden, and empty folder names anywhere", () => {
    const reserved = [{ kind: "notes", message: "uses a reserved folder" }];
    expect(validateLayout(by({ notes: "./.skaldleaf/{story}.md" }))).toEqual(reserved);
    expect(validateLayout(by({ notes: ".SKALDLEAF/{story}.md" }))).toEqual(reserved);
    expect(validateLayout(by({ notes: "Stories/.Obsidian/{story}.md" }))).toEqual(reserved);
    const hidden = (kind: "overview" | "notes") => [{ kind, message: "folder names can't be empty or start with a dot" }];
    expect(validateLayout(by({ overview: ".hidden/{story}/{story}.md" }))).toEqual(hidden("overview"));
    expect(validateLayout(by({ notes: "Stories/./{story}.md" }))).toEqual(hidden("notes"));
    expect(validateLayout(by({ notes: "Stories//{story}.md" }))).toEqual(hidden("notes"));
    expect(validateLayout(by({ notes: "Stories/{story}/.md" }))).toEqual(hidden("notes"));
  });

  it("validateLayout flags variables in the wrong pattern", () => {
    expect(validateLayout(by({ overview: "Universes/{universe}/{story}.md" }))).toEqual([{ kind: "overview", message: "can't use {universe}" }]);
    expect(validateLayout(by({ library: "Library/{story}/" }))).toEqual([{ kind: "library", message: "can't use {story}" }]);
    expect(validateLayout(by({ universe: "Universes/{story}/{universe}.md" }))).toEqual([{ kind: "universe", message: "can't use {story}" }]);
  });

  it("validateLayout flags a file used as a folder and files that read as overviews", () => {
    const byType = (patch: Partial<Layout>): Layout => ({ ...PRESETS.byType, ...patch });
    expect(validateLayout(byType({ assets: "Stories/{story}.md/" }))).toEqual([{ kind: "assets", message: "conflicts with Story overview" }]);
    expect(validateLayout(byType({ notes: "Stories/{story} Notes.md" }))).toEqual([{ kind: "notes", message: "could be read as a story overview" }]);
  });

  it("previewTree lists per-story files and shared folders", () => {
    const tree = previewTree(PRESETS.byStory, ["The Lighthouse Ledger", "Saltglass"]).split("\n");
    for (const line of ["Stories/", "  Saltglass/", "    Saltglass.md", "    Saltglass.fountain", "    Assets/", "  The Lighthouse Ledger/", "Library/", "Universes/"]) {
      expect(tree).toContain(line);
    }
    const byType = previewTree(PRESETS.byType, ["Saltglass"]).split("\n");
    expect(byType).toContain("Scripts/");
    expect(byType).toContain("  Saltglass.fountain");
  });
});
