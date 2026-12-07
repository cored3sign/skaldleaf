import { describe, expect, it } from "vitest";
import type { Submission } from "../storage/project";
import { story } from "../test/momentum";
import { sessionWin, submissionWins, taskWins } from "./wins";

const row = (where: string, status: string): Submission => ({ where, type: "Fellowship", status, sent: "", deadline: "", response: "", followUp: "" });

describe("task wins", () => {
  it("a ticked task is a small win", () => {
    const before = story();
    expect(taskWins(before, "logline", { ...before, tasks: { logline: "done" } })).toEqual([{ size: "small", text: "Task done: Write the logline", toast: "Done: Write the logline." }]);
  });

  it("the last task of the current stage is also a medium win", () => {
    const before = story({ tasks: { logline: "done", title: "done", synopsis: "done", genre: "done" } });
    const wins = taskWins(before, "comps", { ...before, tasks: { ...before.tasks, comps: "done" } });
    expect(wins.map((w) => [w.size, w.text])).toEqual([
      ["small", "Task done: Pick two or three comparable films"],
      ["medium", "Stage done: Story foundation"],
    ]);
    expect(wins[1].toast).toBe("Story foundation is done. Next: mark it surveyed.");
  });

  it("anything but a new tick is nothing", () => {
    const before = story({ tasks: { logline: "done" } });
    expect(taskWins(before, "logline", { ...before, tasks: {} })).toEqual([]);
    expect(taskWins(before, "title", { ...before, tasks: { ...before.tasks, title: "doing" } })).toEqual([]);
    expect(taskWins(before, "logline", before)).toEqual([]);
  });
});

describe("submission wins", () => {
  it("sending is the big win", () => {
    expect(submissionWins("Saltglass", [row("Harbor Lights Fellowship", "Planning")], [row("Harbor Lights Fellowship", "Submitted")])).toEqual([
      { size: "big", text: "Sent: Harbor Lights Fellowship", toast: "Sent. Harbor Lights Fellowship has Saltglass now." },
    ]);
    expect(submissionWins("Saltglass", [], [row("Lab", "Sent")])[0].size).toBe("big");
  });

  it("a response is a small win, warmer for a yes", () => {
    expect(submissionWins("Saltglass", [row("Lab", "Submitted")], [row("Lab", "Declined")])).toEqual([
      { size: "small", text: "Response: Lab, declined", toast: "Logged: Lab, declined. Sending it was the win." },
    ]);
    expect(submissionWins("Saltglass", [row("Lab", "Submitted")], [row("Lab", "Accepted")])[0].toast).toBe("Accepted by Lab. That's the yes you sent it for.");
  });

  it("an edit that doesn't change the status is nothing", () => {
    expect(submissionWins("Saltglass", [row("Lab", "Submitted")], [{ ...row("Lab", "Submitted"), response: "Soon" }])).toEqual([]);
    expect(submissionWins("Saltglass", [row("Lab", "Planning")], [row("Lab", "Planning")])).toEqual([]);
  });
});

describe("a writing session", () => {
  it("counts from 50 words", () => {
    expect(sessionWin({ words: 100, pages: 1.2 }, { words: 149, pages: 1.4 })).toBeNull();
    expect(sessionWin({ words: 100, pages: 1.2 }, { words: 160, pages: 1.4 })).toEqual({ size: "small", text: "60 new words", toast: "60 new words this session." });
    expect(sessionWin({ words: 100, pages: 1.9 }, { words: 600, pages: 4.1 })).toEqual({ size: "small", text: "500 new words, 3 new pages", toast: "500 new words this session." });
  });
});
