import { describe, expect, it } from "vitest";
import { story } from "../test/momentum";
import { MemoryFs } from "./fs";
import { assessmentText, errorText, pitchOf } from "./opinion";
import { addOverviewNote } from "./project";

const O = { promise: "develop", strengths: ["A clear rivalry", "A strong setting"], risks: ["Familiar setup"], backers: ["Regional film funds"], next_step: "Sharpen the hook." };

describe("the second opinion", () => {
  it("writes an AI-suggested assessment", () => {
    expect(assessmentText(O, "2026-12-07")).toBe(
      "*AI-suggested:* **Second opinion (2026-12-07):** Develop. Strengths: A clear rivalry; A strong setting. Risks: Familiar setup. Who might back it: Regional film funds. Next step: Sharpen the hook.",
    );
    expect(assessmentText({ ...O, promise: "backburner" }, "2026-12-07")).toContain("**Second opinion (2026-12-07):** Back burner.");
  });

  it("sends exactly the preview's fields", () => {
    expect(pitchOf(story({ logline: "L", genre: "Drama", comps: "A, B" }), "S")).toEqual({ title: "Saltglass", format: "Film & TV", form: "Feature film", logline: "L", genre: "Drama", tone: "", comps: "A, B", synopsis: "S" });
  });

  it("turns error codes into plain words", () => {
    expect(errorText("BadKey: Claude didn't accept that API key")).toBe("Claude didn't accept that API key.");
    expect(errorText(new Error("boom"))).toBe("Skaldleaf couldn't get a second opinion. boom");
  });
});

describe("notes on the overview", () => {
  const PATH = "Stories/Saltglass/Saltglass.md";

  it("puts the newest note first under Notes and keeps the rest", async () => {
    const fs = new MemoryFs({ [PATH]: "---\ntitle: Saltglass\n---\n## Synopsis\n\nSnow.\n\n## Notes\n\nKeep the cold.\n\n## Imported\n\nOld.\n" });
    await addOverviewNote(fs, story(), "*AI-suggested:* new");
    expect(fs.files[PATH]).toBe("---\ntitle: Saltglass\n---\n## Synopsis\n\nSnow.\n\n## Notes\n\n*AI-suggested:* new\n\nKeep the cold.\n\n## Imported\n\nOld.\n");
  });

  it("adds a Notes section when there isn't one", async () => {
    const fs = new MemoryFs({ [PATH]: "---\ntitle: Saltglass\n---\n## Synopsis\n\nSnow.\n" });
    await addOverviewNote(fs, story(), "First.");
    expect(fs.files[PATH]).toBe("---\ntitle: Saltglass\n---\n## Synopsis\n\nSnow.\n\n## Notes\n\nFirst.\n");
  });
});
