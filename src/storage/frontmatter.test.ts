import { describe, expect, it } from "vitest";
import { parseNote, stringifyNote, updateFrontmatter } from "./frontmatter";

describe("frontmatter", () => {
  it("parseNote reads frontmatter and body", () => {
    const n = parseNote("---\nskaldleaf: story\nstage: 2\n---\n# Hi\n");
    expect(n.hasFrontmatter).toBe(true);
    expect(n.data.stage).toBe(2);
    expect(n.data.skaldleaf).toBe("story");
    expect(n.body).toBe("# Hi\n");
    expect(n.error).toBeUndefined();
  });

  it("parseNote handles a note without frontmatter", () => {
    const n = parseNote("Just text\n");
    expect(n).toEqual({ data: {}, body: "Just text\n", hasFrontmatter: false });
  });

  it("parseNote reports invalid YAML without throwing", () => {
    const n = parseNote("---\nstage: [\n---\nBody\n");
    expect(n.hasFrontmatter).toBe(true);
    expect(typeof n.error).toBe("string");
    expect(n.error!.length).toBeGreaterThan(0);
    expect(n.body).toBe("Body\n");
  });

  it("updateFrontmatter preserves unknown keys, comments, and body", () => {
    const input = "---\nmykey: 1\n# my comment\nstage: 2\n---\nFree text\n";
    expect(updateFrontmatter(input, { stage: 3 })).toBe("---\nmykey: 1\n# my comment\nstage: 3\n---\nFree text\n");
  });

  it("updateFrontmatter adds frontmatter to a plain note", () => {
    expect(updateFrontmatter("Body", { a: 1 })).toBe("---\na: 1\n---\nBody");
  });

  it("long values stay on one line", () => {
    const logline = "A retired stage magician is crowned king of a seaside carnival and takes the job far too seriously.";
    const out = updateFrontmatter("---\nlogline: x\n---\n", { logline });
    expect(out).toBe(`---\nlogline: ${logline}\n---\n`);
    expect(parseNote(out).data.logline).toBe(logline);
  });

  it("stringifyNote writes frontmatter then body", () => {
    expect(stringifyNote({ skaldleaf: "story", stage: 1 }, "## Synopsis\n")).toBe("---\nskaldleaf: story\nstage: 1\n---\n## Synopsis\n");
  });

  it("a line ending in --- doesn't close the frontmatter", () => {
    const text = "---\ntitle: X\nlogline: a pause---\nstage: 2\n---\nBody\n";
    expect(parseNote(text).data).toEqual({ title: "X", logline: "a pause---", stage: 2 });
    expect(updateFrontmatter(text, { stage: 3 })).toBe("---\ntitle: X\nlogline: a pause---\nstage: 3\n---\nBody\n");
  });

  it("reads and updates an empty frontmatter block", () => {
    expect(parseNote("---\n---\nBody")).toMatchObject({ data: {}, body: "Body", hasFrontmatter: true });
    expect(updateFrontmatter("---\n---\nBody", { stage: 1 })).toBe("---\nstage: 1\n---\nBody");
  });

  it("updateFrontmatter leaves every other line exactly as it was", () => {
    const text = [
      "---",
      "title: Saltglass  # working title",
      "tags: [a, b]",
      "aliases:",
      "- Glass",
      "- Furnace",
      "color: 0x1F",
      "summary: two rivals",
      "  share one furnace",
      "stage: 2",
      "mykey: keep",
      "---",
      "## Notes",
      "",
    ].join("\n");
    expect(updateFrontmatter(text, { stage: 3 })).toBe(text.replace("stage: 2", "stage: 3"));
  });

  it("CRLF notes keep their line endings", () => {
    const text = "---\r\ntitle: X\r\nlogline: old\r\nstage: 1\r\n---\r\nBody\r\n";
    expect(updateFrontmatter(text, { logline: "new" })).toBe(text.replace("logline: old", "logline: new"));
    expect(updateFrontmatter(text, { form: "Short" })).toBe(text.replace("stage: 1\r\n", "stage: 1\r\nform: Short\r\n"));
  });

  it("adds a missing key at the end of the block and quotes values that need it", () => {
    expect(updateFrontmatter("---\ntitle: X\n---\nBody", { stage: 1 })).toBe("---\ntitle: X\nstage: 1\n---\nBody");
    expect(updateFrontmatter("---\nlogline:\nstage: 1\n---\n", { logline: "x" })).toBe("---\nlogline: x\nstage: 1\n---\n");
    for (const logline of ["Who: me", "line one\nline two", "# not a comment", ""]) {
      const out = updateFrontmatter("---\ntitle: X\nlogline: old\nstage: 1\n---\n", { logline });
      expect(parseNote(out).data).toEqual({ title: "X", logline, stage: 1 });
    }
  });
});

describe("removing keys", () => {
  it("drops a key and its nested lines and keeps the rest byte for byte", () => {
    const text = "---\r\ntitle: A # mine\r\ngoal:\r\n  stage: 3\r\n  by: 2027-03-01\r\nstage: 2\r\n---\r\nBody\r\n";
    expect(updateFrontmatter(text, { goal: undefined })).toBe("---\r\ntitle: A # mine\r\nstage: 2\r\n---\r\nBody\r\n");
    expect(updateFrontmatter(text, { missing: undefined })).toBe(text);
  });
});
