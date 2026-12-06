import { describe, expect, it } from "vitest";
import { GUIDES, nextTask, progress, taskIds } from "./guides";
import { FORMATS, PIPELINES } from "./pipeline";

describe("guides", () => {
  it("every format has the eight pipeline stages with unique task ids", () => {
    for (const f of FORMATS) {
      expect(GUIDES[f].stages.map((s) => s.name)).toEqual([...PIPELINES[f]]);
      const ids = taskIds(f);
      expect(new Set(ids).size).toBe(ids.length);
      for (const s of GUIDES[f].stages) expect(s.tasks.length).toBeGreaterThanOrEqual(3);
      for (const x of GUIDES[f].stages.flatMap((s) => s.tasks)) {
        expect(x.why.length).toBeGreaterThan(0);
        expect(x.how.length).toBeGreaterThan(0);
        expect(x.done.length).toBeGreaterThan(0);
      }
      expect(GUIDES[f].glossary.length).toBeGreaterThan(5);
    }
  });

  it("progress counts only done tasks", () => {
    const [a, b] = taskIds("film");
    expect(progress("film", {})).toBe(0);
    expect(progress("film", { [a]: "done", [b]: "doing" })).toBeCloseTo(1 / taskIds("film").length);
  });

  it("nextTask is the first task not done", () => {
    const [a, b] = taskIds("book");
    expect(nextTask("book", { [a]: "done" })).toEqual({ stage: 0, task: GUIDES.book.stages[0].tasks[1] });
    expect(nextTask("book", { [a]: "done" })?.task.id).toBe(b);
    const all = Object.fromEntries(taskIds("game").map((id) => [id, "done"]));
    expect(nextTask("game", all)).toBeNull();
  });
});
