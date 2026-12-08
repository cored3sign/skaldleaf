import { describe, expect, it } from "vitest";
import { FILE_KINDS, PER_STORY_KINDS, PRESETS, parseConfig, previewTree, resolvePath, validateLayout, type Layout } from "./layout";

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
    for (const line of ["Stories/", "  Saltglass/", "    Saltglass.md", "    Saltglass.fountain", "    Assets/", "  The Lighthouse Ledger/", "Library/", "Universes/", "Logbook.md"]) {
      expect(tree).toContain(line);
    }
    const byType = previewTree(PRESETS.byType, ["Saltglass"]).split("\n");
    expect(byType).toContain("Scripts/");
    expect(byType).toContain("  Saltglass.fountain");
  });
});

describe("phase 1 vault configs", () => {
  const old = (layout: Partial<Layout>) => {
    const { plotlines: _dropped, ...rest } = layout as Layout;
    return JSON.stringify({ skaldleaf: 1, name: "Harbor Stories", layout: rest, createdWith: "0.1.0" });
  };

  it("parseConfig upgrades a phase-1 config with a derived plotlines path", () => {
    expect(parseConfig(old(PRESETS.byStory)).layout.plotlines).toBe("Stories/{story}/Plotlines.md");
    expect(parseConfig(old(PRESETS.byType)).layout.plotlines).toBe("Bibles/{story} Plotlines.md");
    expect(parseConfig(old({ ...PRESETS.byStory, bible: "Stories/{story}/Story bible.md" })).layout.plotlines).toBe("Stories/{story}/{story} Plotlines.md");
  });

  it("a derived path that fails validation falls back to a preset path", () => {
    const clash = { ...PRESETS.byStory, scenes: "Stories/{story}/Plotlines.md" };
    expect(parseConfig(old(clash)).layout.plotlines).toBe("Plotlines/{story} Plotlines.md");
  });

  it("parseConfig keeps an existing plotlines pattern", () => {
    const cfg = { skaldleaf: 1, name: "Harbor Stories", layout: { ...PRESETS.byStory, plotlines: "Stories/{story}/Threads.md" }, createdWith: "0.2.0" };
    expect(parseConfig(JSON.stringify(cfg)).layout.plotlines).toBe("Stories/{story}/Threads.md");
  });

  it("plotlines is a per-story kind in both presets", () => {
    expect(FILE_KINDS).toContain("plotlines");
    expect(PER_STORY_KINDS).toContain("plotlines");
    expect(resolvePath(PRESETS.byType, "plotlines", { story: "Saltglass" })).toBe("Plotlines/Saltglass Plotlines.md");
  });
});

describe("the logbook", () => {
  const without = (l: Layout, extra: Partial<Layout> = {}) => {
    const layout: Partial<Layout> = { ...l, ...extra };
    delete layout.logbook;
    return JSON.stringify({ skaldleaf: 1, name: "Harbor Stories", layout, createdWith: "0.2.0" });
  };

  it("has a logbook at the vault root in both presets", () => {
    expect(PRESETS.byStory.logbook).toBe("Logbook.md");
    expect(PRESETS.byType.logbook).toBe("Logbook.md");
    expect(validateLayout(PRESETS.byStory)).toEqual([]);
    expect(validateLayout(PRESETS.byType)).toEqual([]);
  });

  it("rejects a logbook pattern with {story}", () => {
    expect(validateLayout({ ...PRESETS.byStory, logbook: "{story}/Log.md" })).toContainEqual({ kind: "logbook", message: "can't use {story}" });
  });

  it("opens a config written before the logbook existed", () => {
    expect(parseConfig(without(PRESETS.byStory)).layout.logbook).toBe("Logbook.md");
    const flat = parseConfig(without(PRESETS.byStory, { overview: "{story}.md" })).layout;
    expect(flat.logbook).toBe("Logbook/Logbook.md");
    expect(validateLayout(flat).filter((i) => i.kind === "logbook")).toEqual([]);
  });

  it("opens a phase-1 config, made before both plotlines and the logbook", () => {
    const plotlines = ["Stories/{story}/Plotlines.md", "Bibles/{story} Plotlines.md"];
    for (const [i, preset] of [PRESETS.byStory, PRESETS.byType].entries()) {
      const layout: Partial<Layout> = { ...preset };
      delete layout.plotlines;
      delete layout.logbook;
      const parsed = parseConfig(JSON.stringify({ skaldleaf: 1, name: "Harbor Stories", layout, createdWith: "0.1.0" })).layout;
      expect(parsed.plotlines).toBe(plotlines[i]);
      expect(parsed.logbook).toBe("Logbook.md");
      expect(validateLayout(parsed)).toEqual([]);
    }
  });
});
