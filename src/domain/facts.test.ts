import { describe, expect, it } from "vitest";
import { character, project, words } from "../test/momentum";
import { factsOf, wordCount } from "./facts";

describe("story facts", () => {
  it("counts words", () => {
    expect(wordCount("  one two\nthree  ")).toBe(3);
    expect(wordCount("")).toBe(0);
  });

  it("reads a draft's words, pages, title page and ending", () => {
    const draft = "Title: Saltglass\nAuthor: A. Writer\n\nINT. FURNACE - NIGHT\n\nIne works the glass.\n\nFADE OUT.\n\n";
    const f = factsOf(project({ draft }));
    expect(f).toMatchObject({ titlePage: true, ended: true, words: wordCount(draft) });
    expect(f.pages).toBeGreaterThan(0);
    expect(factsOf(project({ draft: "INT. FURNACE - NIGHT\n\nIne works.\n\n> THE END <\n" })).ended).toBe(true);
    expect(factsOf(project({ draft: "INT. FURNACE - NIGHT\n\nThe end is near.\n" }))).toMatchObject({ ended: false, titlePage: false });
    expect(factsOf(project()).pages).toBe(0);
  });

  it("counts characters with a name, a want and a need", () => {
    const f = factsOf(project({ characters: [character("Ines", { Wants: "the furnace", Needs: "a partner" }), character("Tomas", { Want: "to leave" }), character(" ", { Wants: "" })] }));
    expect(f).toMatchObject({ characters: 3, named: 2, withWant: 2, withNeed: 1 });
  });

  it("counts the rest", () => {
    const f = factsOf(project({ synopsis: words(151), landmarks: ["a", "b"], submissions: [{ where: "Lab", type: "", status: "", sent: "", deadline: "", response: "", followUp: "" }], versions: [{ n: 1, date: "", note: "" }] }));
    expect(f).toMatchObject({ synopsisWords: 151, landmarks: 2, submissions: 1, versions: 1 });
  });
});
