import { describe, expect, it } from "vitest";
import { appendToLogbook, formatEntry, parseLogbook, weekOf } from "./logbook";

const e = (date: string, story: string, text: string) => ({ date, story, text });

describe("weeks", () => {
  it("start on Monday", () => {
    expect(weekOf("2026-12-06")).toBe("2026-11-30");
    expect(weekOf("2026-11-30")).toBe("2026-11-30");
    expect(weekOf("2027-01-01")).toBe("2026-12-28");
  });
});

describe("the logbook", () => {
  const first = appendToLogbook(null, [e("2026-12-04", "Saltglass", "Task done: Write the logline")]);

  it("starts a new file with its frontmatter and a week heading", () => {
    expect(first).toBe("---\nskaldleaf: logbook\n---\n\n## Week of 2026-11-30\n\n- 2026-12-04 · Saltglass · Task done: Write the logline\n");
  });

  it("puts a new week above older ones", () => {
    const next = appendToLogbook(first, [e("2026-12-07", "Lanternfall", "Sent: Harbor Lights")]);
    expect(next).toBe("---\nskaldleaf: logbook\n---\n\n## Week of 2026-12-07\n\n- 2026-12-07 · Lanternfall · Sent: Harbor Lights\n\n## Week of 2026-11-30\n\n- 2026-12-04 · Saltglass · Task done: Write the logline\n");
  });

  it("puts a new line first in its week", () => {
    const next = appendToLogbook(first, [e("2026-12-05", "Saltglass", "New character: Ines")]);
    expect(next).toContain("## Week of 2026-11-30\n\n- 2026-12-05 · Saltglass · New character: Ines\n- 2026-12-04 · Saltglass");
  });

  it("keeps the writer's lines", () => {
    const original = "---\r\nskaldleaf: logbook\r\n---\r\n\r\nMy own heading\r\n\r\n## Week of 2026-11-23\r\n\r\n- coffee with an editor\r\n\r\n## Week of 2026-11-30\r\n\r\n- 2026-12-01 · Saltglass · Task done: Lock a working title\r\n";
    const out = appendToLogbook(original, [e("2026-12-02", "Saltglass", "Stage done: Story foundation")]);
    for (const line of original.split("\r\n")) expect(out).toContain(line);
    expect(out.split("\r\n").length).toBe(original.split("\r\n").length + 1);
    expect(out).toContain("## Week of 2026-11-30\r\n\r\n- 2026-12-02 · Saltglass · Stage done: Story foundation\r\n- 2026-12-01");
    expect(parseLogbook(out)).toEqual([e("2026-12-02", "Saltglass", "Stage done: Story foundation"), e("2026-12-01", "Saltglass", "Task done: Lock a working title")]);
  });

  it("reads text that itself has a separator", () => {
    expect(parseLogbook("- 2026-12-01 · Saltglass · Sent: Lab · second round\n")).toEqual([e("2026-12-01", "Saltglass", "Sent: Lab · second round")]);
  });

  it("adds several lines at once, newest first", () => {
    const out = appendToLogbook(null, [e("2026-12-01", "A", "one"), e("2026-12-03", "B", "two")]);
    expect(out.indexOf("· B · two")).toBeLessThan(out.indexOf("· A · one"));
    expect(formatEntry(e("2026-12-01", "A", "one"))).toBe("- 2026-12-01 · A · one");
  });
});
