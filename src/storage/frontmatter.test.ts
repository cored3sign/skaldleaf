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
});
