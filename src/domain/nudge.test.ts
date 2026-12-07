import { describe, expect, it } from "vitest";
import { story } from "../test/momentum";
import { goalPct, nudgeFor, projectPct, stageStats } from "./nudge";

const done = (...ids: string[]) => Object.fromEntries(ids.map((i) => [i, "done" as const]));
const book = (tasks: string[], over = {}) => story({ format: "book", stage: 3, tasks: done(...tasks), ...over });

describe("percentages", () => {
  it("count confirmed tasks only", () => {
    const s = story({ tasks: { ...done("logline", "title"), synopsis: "doing" } });
    expect(stageStats(s, ["genre"]).pct).toBe(40);
    expect(stageStats(s, ["genre"])).toMatchObject({ total: 5, done: 2 });
    expect(stageStats(s, ["genre"]).suggested.map((t) => t.id)).toEqual(["genre"]);
    expect(stageStats(s, ["genre"]).open.map((t) => t.id)).toEqual(["synopsis", "comps"]);
    expect(projectPct(s)).toBe(4);
  });

  it("measure a goal over the stages up to it", () => {
    expect(goalPct(story())).toBeNull();
    expect(goalPct(story({ goal: { stage: 3 }, tasks: done("logline", "title", "synopsis", "genre", "comps", "names", "bios", "arc", "theme", "world", "beats", "setpieces") }))).toBe(80);
  });
});

describe("almost there", () => {
  it("one task left names it", () => {
    expect(nudgeFor(book(["structure", "pov", "bookscenes"]), [])).toEqual({ kind: "tasks-left", text: "Almost there! 1 task left in Outline: Draft a chapter outline.", taskId: "chapters" });
  });

  it("two tasks left names the first", () => {
    expect(nudgeFor(story({ format: "game", tasks: done("hook", "pillars") }), [])?.text).toBe("Almost there! 2 tasks left in Concept: Describe the core loop.");
  });

  it("asks to confirm when only suggested tasks remain", () => {
    expect(nudgeFor(book(["structure", "pov", "bookscenes"]), ["chapters"])).toEqual({ kind: "confirm", text: "Almost there! Confirm 1 task to finish Outline.", taskId: "chapters" });
    expect(nudgeFor(book(["structure", "pov"]), ["chapters", "bookscenes"])?.text).toBe("Almost there! Confirm 2 tasks to finish Outline.");
  });

  it("offers to survey a finished stage", () => {
    expect(nudgeFor(book(["structure", "chapters", "pov", "bookscenes"]), [])).toEqual({ kind: "stage-done", text: "Stage done! Mark it surveyed?" });
  });

  it("speaks up near a goal", () => {
    const s = story({ stage: 3, goal: { stage: 3 }, tasks: done("logline", "title", "synopsis", "genre", "comps", "names", "bios", "arc", "theme", "world", "beats", "setpieces") });
    expect(nudgeFor(s, [])).toEqual({ kind: "goal", text: "Almost there! 80% of the way to finishing stage 3." });
  });

  it("stays quiet otherwise", () => {
    expect(nudgeFor(story(), [])).toBeNull();
    const all = Object.fromEntries(["paths", "targets", "feebudget", "waves", "follow", "network", "next"].map((i) => [i, "done" as const]));
    expect(nudgeFor(story({ stage: 8, tasks: all }), [])).toBeNull();
  });
});
