import { describe, expect, it } from "vitest";
import type { Submission } from "../storage/project";
import { story } from "../test/momentum";
import { daysLeft } from "./dates";
import { isResponse, isSent, openDeadlines, withinReach, type Deadline } from "./reach";

const NOW = "2026-12-06";
const done = (...ids: string[]) => Object.fromEntries(ids.map((i) => [i, "done" as const]));
const row = (where: string, deadline: string, status = "Planning"): Submission => ({ where, type: "Fellowship", status, sent: "", deadline, response: "", followUp: "" });
// Film stage 1 has five tasks: logline title synopsis genre comps.
const near = (title: string, left: number, over = {}) => story({ key: title, title, tasks: done(...["logline", "title", "synopsis", "genre", "comps"].slice(0, 5 - left)), ...over });
const reach = (stories: ReturnType<typeof story>[], extra: { deadlines?: Record<string, Deadline[]>; suggested?: Record<string, string[]>; log?: { date: string; story: string; text: string }[] } = {}) =>
  withinReach({ stories, suggested: extra.suggested ?? {}, deadlines: extra.deadlines ?? {}, log: extra.log ?? [], now: NOW });

describe("dates", () => {
  it("counts days and ignores what it can't read", () => {
    expect(daysLeft("2026-12-15", NOW)).toBe(9);
    expect(daysLeft("March 3", NOW)).toBeNull();
  });
});

describe("statuses", () => {
  it("know what was sent and what came back", () => {
    for (const s of ["Sent", "submitted", "Under review", "ACCEPTED", "rejected", "Declined", "passed"]) expect(isSent(s)).toBe(true);
    for (const s of ["Planning", "", "Withdrawn"]) expect(isSent(s)).toBe(false);
    expect(isResponse("Declined")).toBe(true);
    expect(isResponse("Submitted")).toBe(false);
  });
});

describe("open deadlines", () => {
  it("keep only future, unsent rows with a readable date, nearest first", () => {
    const rows = [row("Far Lab", "2026-12-30"), row("Harbor Lights Fellowship", "2026-12-15"), row("Old", "2026-12-01"), row("Words", "March 3"), row("Gone", "2026-12-10", "Submitted"), row("Today", NOW)];
    expect(openDeadlines("Saltglass", rows, NOW)).toEqual([
      { story: "Saltglass", where: "Today", days: 0 },
      { story: "Saltglass", where: "Harbor Lights Fellowship", days: 9 },
      { story: "Saltglass", where: "Far Lab", days: 24 },
    ]);
  });
});

describe("within reach", () => {
  it("puts a deadline within 14 days first, with its line", () => {
    const items = reach([near("Lanternfall", 1), near("Saltglass", 4)], { deadlines: { Saltglass: [{ story: "Saltglass", where: "Harbor Lights Fellowship", days: 9 }] } });
    expect(items.map((i) => i.line)).toEqual(["Saltglass: Harbor Lights Fellowship closes in 9 days", "Lanternfall: 1 task from finishing Story foundation"]);
  });

  it("ignores a deadline 20 days out", () => {
    const items = reach([near("Lanternfall", 1), near("Saltglass", 4)], { deadlines: { Saltglass: [{ story: "Saltglass", where: "Far Lab", days: 20 }] } });
    expect(items.map((i) => i.story.title)).toEqual(["Lanternfall", "Saltglass"]);
  });

  it("says tomorrow and today", () => {
    expect(reach([near("A", 3)], { deadlines: { A: [{ story: "A", where: "Lab", days: 1 }] } })[0].line).toBe("A: Lab closes tomorrow");
    expect(reach([near("A", 3)], { deadlines: { A: [{ story: "A", where: "Lab", days: 0 }] } })[0].line).toBe("A: Lab closes today");
  });

  it("counts suggested tasks as done", () => {
    const items = reach([near("Lanternfall", 2), near("Saltglass", 3)], { suggested: { Saltglass: ["genre", "comps"] } });
    expect(items[0].story.title).toBe("Saltglass");
    expect(items[0].line).toBe("Saltglass: 1 task from finishing Story foundation");
  });

  it("offers to survey a finished stage, and to confirm suggested ones", () => {
    expect(reach([near("A", 0)])[0].line).toBe("A: Story foundation is done. Mark it surveyed?");
    expect(reach([near("A", 1)], { suggested: { A: ["comps"] } })[0].line).toBe("A: confirm 1 task to finish Story foundation");
  });

  it("leaves the back burner out unless a deadline is close", () => {
    expect(reach([near("A", 1, { promise: "backburner" })])).toEqual([]);
    expect(reach([near("A", 1, { promise: "backburner" })], { deadlines: { A: [{ story: "A", where: "Lab", days: 3 }] } })).toHaveLength(1);
  });

  it("breaks ties by promise, then the newest step, then title", () => {
    const stories = [near("Dev", 2, { promise: "develop" }), near("Plain", 2), near("Push", 2, { promise: "push" })];
    expect(reach(stories).map((i) => i.story.title)).toEqual(["Push", "Plain", "Dev"]);
    const log = [{ date: "2026-12-05", story: "B", text: "Task done: x" }, { date: "2026-12-01", story: "A", text: "Task done: x" }];
    expect(reach([near("A", 2), near("B", 2), near("C", 2)], { log }).map((i) => i.story.title)).toEqual(["B", "A", "C"]);
  });

  it("leaves out finished and untouched stories, and shows three at most", () => {
    const all = done("paths", "targets", "feebudget", "waves", "follow", "network", "next");
    expect(reach([story({ stage: 8, tasks: all }), story({ key: "B", title: "B" })])).toEqual([]);
    expect(reach([near("A", 1), near("B", 2), near("C", 3), near("D", 4)])).toHaveLength(3);
  });

  it("carries the story's nudge", () => {
    expect(reach([near("A", 1)])[0].nudge?.kind).toBe("tasks-left");
  });
});
