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
