import { describe, expect, it } from "vitest";
import { MemoryFs } from "./fs";
import { PRESETS } from "./layout";
import { readLogbook, writeWins } from "./logbook";

describe("logbook storage", () => {
  it("reads nothing from a vault without a logbook", async () => {
    expect(await readLogbook(new MemoryFs({}), PRESETS.byStory)).toEqual([]);
  });

  it("creates the logbook on the first win and adds to it after", async () => {
    const fs = new MemoryFs({});
    await writeWins(fs, PRESETS.byStory, []);
    expect(await fs.exists("Logbook.md")).toBe(false);
    await writeWins(fs, PRESETS.byStory, [{ date: "2026-12-04", story: "Saltglass", text: "Task done: Write the logline" }]);
    await writeWins(fs, PRESETS.byStory, [{ date: "2026-12-05", story: "Saltglass", text: "New character: Ines" }]);
    expect((await readLogbook(fs, PRESETS.byStory)).map((x) => x.text)).toEqual(["New character: Ines", "Task done: Write the logline"]);
  });
});
