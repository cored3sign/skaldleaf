import { describe, expect, it } from "vitest";
import { habitProgress, weekSummary } from "./week";

const e = (date: string, text: string, story = "Saltglass") => ({ date, story, text });
const LOG = [
  e("2026-12-06", "120 new words, 2 new pages"),
  e("2026-12-05", "Task done: Write the logline"),
  e("2026-12-04", "Stage done: Story foundation"),
  e("2026-12-04", "Stage surveyed: Story foundation"),
  e("2026-12-03", "Sent: Harbor Lights Fellowship"),
  e("2026-12-02", "New scene card: The furnace"),
  e("2026-12-01", "3 new scene cards (written outside Skaldleaf)"),
  e("2026-11-30", "200 new draft words, 1 new draft page (written outside Skaldleaf)"),
  e("2026-11-29", "Task done: Lock a working title"),
];

describe("this week on the map", () => {
  it("counts this week's steps by kind", () => {
    expect(weekSummary(LOG, "2026-12-06")).toEqual({ week: "2026-11-30", steps: 8, words: 320, tasks: 1, cards: 4, sends: 1, stages: ["Story foundation"], total: 9 });
  });

  it("starts fresh on Monday", () => {
    expect(weekSummary(LOG, "2026-12-07")).toMatchObject({ week: "2026-12-07", steps: 0, total: 9 });
  });
});

describe("the habit", () => {
  it("adds this week's pages or words", () => {
    expect(habitProgress(LOG, { n: 3, unit: "pages" }, "2026-12-06")).toEqual({ done: 3, goal: 3 });
    expect(habitProgress(LOG, { n: 500, unit: "words" }, "2026-12-06")).toEqual({ done: 320, goal: 500 });
  });
});
