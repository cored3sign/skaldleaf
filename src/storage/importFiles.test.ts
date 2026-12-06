import { describe, expect, it } from "vitest";
import { MemoryFs, type ImportReader } from "./fs";
import { guessFormat, importFiles } from "./importFiles";
import { PRESETS } from "./layout";
import { listStories } from "./stories";
import { sampleFiles } from "../test/sampleVault";

const PICKED: Record<string, string> = {
  "/tmp/drafts/Tin Crown.md": "---\ntags: [novel, carnival]\nstatus: idea\n---\nA carnival queen loses her crown to a stranger.\n\nShe wants it back by the last night of the fair.\n",
  "/tmp/drafts/Night Ferry.fountain": "Title: Night Ferry\n\nINT. FERRY CABIN - NIGHT\n\nRain on the glass.\n",
  "/tmp/drafts/Copper Bell.txt": "A bell that rings once for every lie told in the square.\n",
};

const reader: ImportReader = {
  async read(path) {
    if (!(path in PICKED)) throw "NotFound: the folder or file does not exist";
    return { name: path.split("/").pop()!, contents: PICKED[path] };
  },
};

describe("guessFormat", () => {
  it("guesses from the extension and tags", () => {
    expect(guessFormat("Night Ferry.fountain", ["novel"])).toBe("film");
    expect(guessFormat("Tin Crown.md", ["Novel", "carnival"])).toBe("book");
    expect(guessFormat("Notes.md", ["book-ideas"])).toBe("book");
    expect(guessFormat("Lamps.md", ["video-games"])).toBe("game");
    expect(guessFormat("Copper Bell.txt", [])).toBe("film");
  });
});

describe("importFiles", () => {
  it("imports markdown into the overview", async () => {
    const fs = new MemoryFs(sampleFiles());
    const [story] = await importFiles(fs, PRESETS.byStory, reader, [{ path: "/tmp/drafts/Tin Crown.md", title: "Tin Crown", format: "book", form: "Novel" }]);
    expect(story).toMatchObject({ key: "Tin Crown", format: "book", importedFrom: "Tin Crown.md", stage: 1 });
    const text = fs.files["Stories/Tin Crown/Tin Crown.md"];
    expect(text).toContain("imported_from: Tin Crown.md\n");
    expect(text).toContain("## Imported\n\nA carnival queen loses her crown to a stranger.\n\nShe wants it back by the last night of the fair.\n");
    expect(text).not.toContain("status: idea");
    expect(fs.writes).toEqual(["Stories/Tin Crown/Tin Crown.md"]);
  });

  it("imports text files whole", async () => {
    const fs = new MemoryFs(sampleFiles());
    await importFiles(fs, PRESETS.byStory, reader, [{ path: "/tmp/drafts/Copper Bell.txt", title: "Copper Bell", format: "film", form: "Short" }]);
    expect(fs.files["Stories/Copper Bell/Copper Bell.md"]).toContain("## Imported\n\nA bell that rings once for every lie told in the square.\n");
  });

  it("imports fountain as the draft", async () => {
    const fs = new MemoryFs(sampleFiles());
    await importFiles(fs, PRESETS.byType, reader, [{ path: "/tmp/drafts/Night Ferry.fountain", title: "Night Ferry", format: "film", form: "Feature film" }]);
    expect(fs.writes).toEqual(["Stories/Night Ferry.md", "Scripts/Night Ferry.fountain"]);
    expect(fs.files["Scripts/Night Ferry.fountain"]).toBe(PICKED["/tmp/drafts/Night Ferry.fountain"]);
    expect(fs.files["Stories/Night Ferry.md"]).not.toContain("## Imported");
  });

  it("stores only the file name", async () => {
    const fs = new MemoryFs(sampleFiles());
    const picks = Object.keys(PICKED).map((path) => ({ path, title: path.split("/").pop()!.replace(/\.[^.]+$/, ""), format: "film" as const, form: "Feature film" }));
    const stories = await importFiles(fs, PRESETS.byStory, reader, picks);
    expect(stories).toHaveLength(3);
    for (const rel of fs.writes) expect(fs.files[rel]).not.toContain("/tmp/drafts");
    expect((await listStories(fs, PRESETS.byStory)).stories).toHaveLength(6);
  });

  it("gives a clashing title its own name", async () => {
    const fs = new MemoryFs(sampleFiles());
    const [story] = await importFiles(fs, PRESETS.byStory, reader, [{ path: "/tmp/drafts/Copper Bell.txt", title: "Saltglass", format: "film", form: "Short" }]);
    expect(story.key).toBe("Saltglass 2");
    expect(fs.files["Stories/Saltglass/Saltglass.md"]).toBe(sampleFiles()["Stories/Saltglass/Saltglass.md"]);
  });

  it("never drops an imported script into an existing draft", async () => {
    const fs = new MemoryFs({ ...sampleFiles(), "Scripts/Night Ferry.fountain": "OLD DRAFT\n" });
    const [story] = await importFiles(fs, PRESETS.byType, reader, [{ path: "/tmp/drafts/Night Ferry.fountain", title: "Night Ferry", format: "film", form: "Feature film" }]);
    expect(story.key).toBe("Night Ferry 2");
    expect(fs.files["Scripts/Night Ferry 2.fountain"]).toBe(PICKED["/tmp/drafts/Night Ferry.fountain"]);
    expect(fs.files["Scripts/Night Ferry.fountain"]).toBe("OLD DRAFT\n");
  });
});
