import { describe, expect, it } from "vitest";
import { MemoryFs } from "./fs";
import { PRESETS } from "./layout";
import { createStory, ensureFile, listStories, setEmblem, setGoal, setLogline, setPromise, setStage } from "./stories";
import { sampleFiles } from "../test/sampleVault";

const L = PRESETS.byStory;

describe("stories", () => {
  it("listStories reads the sample vault", async () => {
    const { stories, problems } = await listStories(new MemoryFs(sampleFiles()), L);
    expect(problems).toEqual([]);
    expect(stories.map((s) => s.title)).toEqual(["Lanternfall", "Saltglass", "The Lighthouse Ledger"]);
    const salt = stories.find((s) => s.title === "Saltglass")!;
    expect(salt).toMatchObject({ key: "Saltglass", format: "film", stage: 3, path: "Stories/Saltglass/Saltglass.md" });
  });

  it("listStories skips malformed notes and reports them", async () => {
    const fs = new MemoryFs({
      ...sampleFiles(),
      "Stories/Broken/Broken.md": "---\nstage: [\n---\n",
      "Stories/Odd/Odd.md": "---\nskaldleaf: story\ntitle: Odd\nformat: poem\nstage: 1\n---\n",
      "Stories/Plain/Plain.md": "Just some text I wrote by hand.\n",
    });
    const { stories, problems } = await listStories(fs, L);
    expect(stories).toHaveLength(3);
    expect(problems).toEqual([
      { path: "Stories/Broken/Broken.md", reason: "invalid frontmatter" },
      { path: "Stories/Odd/Odd.md", reason: "unknown format: poem" },
      { path: "Stories/Plain/Plain.md", reason: "missing frontmatter" },
    ]);
  });

  it("listStories ignores section files beside the overview", async () => {
    const fs = new MemoryFs({ ...sampleFiles(), "Stories/Saltglass/Characters.md": "## Odile\n" });
    expect((await listStories(fs, L)).problems).toEqual([]);
  });

  it("createStory writes exactly one file", async () => {
    const fs = new MemoryFs(sampleFiles());
    const story = await createStory(fs, L, { title: "Tin Crown", format: "film", form: "Feature film" });
    expect(fs.writes).toEqual(["Stories/Tin Crown/Tin Crown.md"]);
    expect(story).toMatchObject({ key: "Tin Crown", title: "Tin Crown", stage: 1, format: "film", form: "Feature film" });
    expect(fs.files["Stories/Tin Crown/Tin Crown.md"]).toMatch(/^---\nskaldleaf: story\ntitle: Tin Crown\n/);
  });

  it("createStory avoids collisions and round-trips unicode", async () => {
    const fs = new MemoryFs(sampleFiles());
    expect((await createStory(fs, L, { title: "Saltglass", format: "film", form: "Short" })).key).toBe("Saltglass 2");
    await createStory(fs, L, { title: "Ночной дозор", format: "book", form: "Novel" });
    const titles = (await listStories(fs, L)).stories.map((s) => s.title);
    expect(titles).toContain("Ночной дозор");
    expect(titles.filter((t) => t === "Saltglass")).toHaveLength(2);
  });

  it("createStory follows the byType layout", async () => {
    const fs = new MemoryFs({});
    await createStory(fs, PRESETS.byType, { title: "Tin Crown", format: "film", form: "Feature film" });
    expect(fs.writes).toEqual(["Stories/Tin Crown.md"]);
    expect((await listStories(fs, PRESETS.byType)).stories[0].title).toBe("Tin Crown");
  });

  it("ensureFile creates on first use only", async () => {
    const fs = new MemoryFs(sampleFiles());
    const salt = (await listStories(fs, L)).stories.find((s) => s.key === "Saltglass")!;
    expect(await ensureFile(fs, L, "characters", salt, "# Characters\n")).toBe("Stories/Saltglass/Characters.md");
    await ensureFile(fs, L, "characters", salt, "# Characters\n");
    expect(fs.writes).toEqual(["Stories/Saltglass/Characters.md"]);
  });

  it("setStage clamps and preserves other content", async () => {
    const fs = new MemoryFs(sampleFiles());
    const path = "Stories/Saltglass/Saltglass.md";
    fs.files[path] = fs.files[path].replace("stage: 3\n", "stage: 3\nmykey: keep\n") + "My own words.\n";
    const salt = (await listStories(fs, L)).stories.find((s) => s.key === "Saltglass")!;
    expect((await setStage(fs, salt, 9)).stage).toBe(8);
    expect(fs.files[path]).toContain("stage: 8\nmykey: keep\n");
    expect(fs.files[path].endsWith("My own words.\n")).toBe(true);
    expect((await setStage(fs, salt, 0)).stage).toBe(1);
  });

  it("setLogline updates only the logline", async () => {
    const fs = new MemoryFs(sampleFiles());
    const salt = (await listStories(fs, L)).stories.find((s) => s.key === "Saltglass")!;
    const before = fs.files[salt.path];
    const after = await setLogline(fs, salt, "Two rivals, one furnace.");
    expect(after.logline).toBe("Two rivals, one furnace.");
    expect(fs.files[salt.path].replace(/^logline: .*$/m, "")).toBe(before.replace(/^logline: .*$/m, ""));
  });

  it("MemoryFs rejects paths that leave the vault", async () => {
    const fs = new MemoryFs({});
    await expect(fs.write("../x.md", "")).rejects.toThrow(/OutsideVault/);
    await expect(fs.write("/tmp/x.md", "")).rejects.toThrow(/OutsideVault/);
  });

  it("createStory never lets an overview share a path with another story file", async () => {
    const fs = new MemoryFs(sampleFiles());
    const notes = await createStory(fs, PRESETS.byStory, { title: "Notes", format: "film", form: "Short" });
    expect(notes.key).toBe("Notes 2");
    expect(notes.path).toBe("Stories/Notes 2/Notes 2.md");
    expect((await createStory(fs, PRESETS.byStory, { title: "bible", format: "film", form: "Short" })).key).toBe("bible 2");
    expect((await createStory(fs, PRESETS.byType, { title: "Notes", format: "film", form: "Short" })).key).toBe("Notes");
  });

  it("listStories reports a file it can't read and lists the rest", async () => {
    const fs = new MemoryFs(sampleFiles());
    const read = fs.read.bind(fs);
    fs.read = async (rel: string) => {
      if (rel === "Stories/Saltglass/Saltglass.md") throw "Io: stream did not contain valid UTF-8";
      return read(rel);
    };
    const { stories, problems } = await listStories(fs, PRESETS.byStory);
    expect(stories.map((s) => s.title)).toEqual(["Lanternfall", "The Lighthouse Ledger"]);
    expect(problems).toEqual([{ path: "Stories/Saltglass/Saltglass.md", reason: "can't be read" }]);
  });

  it("createStory doesn't reuse the name of a file already in the vault", async () => {
    const fs = new MemoryFs({ ...sampleFiles(), "Stories/Broken/Broken.md": "---\ntitle: [\n---\n" });
    const story = await createStory(fs, PRESETS.byStory, { title: "Broken", format: "film", form: "Short" });
    expect(story.key).toBe("Broken 2");
    expect(fs.files["Stories/Broken/Broken.md"]).toBe("---\ntitle: [\n---\n");
  });

  describe("promise and goal", () => {
    const note = (extra: string) => `---\nskaldleaf: story\ntitle: Saltglass\nformat: film\nstage: 2\nlogline: x\n${extra}custom: keep me\n---\n## Synopsis\n`;
    const read = async (extra: string) => {
      const fs = new MemoryFs({ "Stories/Saltglass/Saltglass.md": note(extra) });
      return { fs, story: (await listStories(fs, L)).stories[0] };
    };

    it("reads a rating and a milestone goal", async () => {
      const { story } = await read("promise: push\npromise_by: Claude\npromise_on: 2026-12-06\ngoal:\n  stage: 3\n  by: 2027-03-01\ncreated: 2026-11-02\n");
      expect(story).toMatchObject({ promise: "push", promiseBy: "Claude", promiseOn: "2026-12-06", goal: { stage: 3, by: "2027-03-01" }, created: "2026-11-02" });
    });

    it("ignores a rating or goal it can't read", async () => {
      expect((await read("promise: maybe\ngoal:\n  stage: 9\n")).story).toMatchObject({ promise: undefined, goal: undefined });
      expect((await read("goal:\n  stage: x\n")).story.goal).toBeUndefined();
      expect((await read("goal:\n  stage: 3\n  by: soon\n")).story.goal).toEqual({ stage: 3 });
    });

    it("setPromise writes who rated it and when, and clears all three", async () => {
      const { fs, story } = await read("");
      const rated = await setPromise(fs, story, "develop", "writer");
      expect(rated).toMatchObject({ promise: "develop", promiseBy: "writer" });
      let text = fs.files["Stories/Saltglass/Saltglass.md"];
      expect(text).toContain("promise: develop\npromise_by: writer\npromise_on: ");
      const cleared = await setPromise(fs, rated, null, "writer");
      text = fs.files["Stories/Saltglass/Saltglass.md"];
      expect(cleared.promise).toBeUndefined();
      expect(text).not.toContain("promise");
      expect(text).toContain("custom: keep me");
    });

    it("setGoal round-trips and clears", async () => {
      const { fs, story } = await read("");
      await setGoal(fs, story, { stage: 4, by: "2027-03-01" });
      expect((await listStories(fs, L)).stories[0].goal).toEqual({ stage: 4, by: "2027-03-01" });
      await setGoal(fs, story, null);
      expect(fs.files["Stories/Saltglass/Saltglass.md"]).not.toContain("goal");
      expect((await listStories(fs, L)).stories[0].goal).toBeUndefined();
    });

    it("reads a chosen drawing and ignores one Skaldleaf doesn't have", async () => {
      expect((await read("emblem: ship\n")).story.emblem).toBe("ship");
      expect((await read("emblem: dragon-of-doom\n")).story.emblem).toBeUndefined();
    });

    it("setEmblem saves a choice and clears it back to automatic", async () => {
      const { fs, story } = await read("");
      const chosen = await setEmblem(fs, story, "ship");
      expect(chosen.emblem).toBe("ship");
      expect(fs.files["Stories/Saltglass/Saltglass.md"]).toContain("emblem: ship\n");
      const auto = await setEmblem(fs, chosen, null);
      expect(auto.emblem).toBeUndefined();
      expect(fs.files["Stories/Saltglass/Saltglass.md"]).not.toContain("emblem");
    });
  });
});
