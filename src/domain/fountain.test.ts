import { describe, expect, it } from "vitest";
import { pageCount, pageCountOf, parseFountain } from "./fountain";

const SCRIPT = `Title: Saltglass
Credit: Written by
Author: A. Writer

INT. GLASSWORKS - MORNING

Ada pulls a cold blowpipe from the rack.

BRAM (O.S.)
(calling)
You're late.

ADA ^
I'm early. It's broken.

CUT TO:

.UPSTAIRS LOFT

> THE END <

> SMASH CUT TO:

@McKAY
Hello.
`;

describe("fountain", () => {
  it("parses headings, characters, dialogue, parentheticals, transitions", () => {
    const els = parseFountain(SCRIPT).map(({ t, s, scene }) => [t, s, scene]);
    expect(els).toEqual([
      ["slug", "INT. GLASSWORKS - MORNING", 0],
      ["act", "Ada pulls a cold blowpipe from the rack.", 0],
      ["chr", "BRAM (O.S.)", 0],
      ["par", "(calling)", 0],
      ["dlg", "You're late.", 0],
      ["chr", "ADA", 0],
      ["dlg", "I'm early. It's broken.", 0],
      ["trn", "CUT TO:", 0],
      ["slug", "UPSTAIRS LOFT", 1],
      ["ctr", "THE END", 1],
      ["trn", "SMASH CUT TO:", 1],
      ["chr", "McKAY", 1],
      ["dlg", "Hello.", 1],
    ]);
  });

  it("records source lines for scene headings", () => {
    const slugs = parseFountain(SCRIPT).filter((e) => e.t === "slug");
    expect(slugs.map((s) => s.line)).toEqual([4, 17]);
  });

  it("hides notes and boneyard", () => {
    const src = "INT. A - DAY\n\nShe waits. [[fix this]]\n\n/* old\n\nBOB\nCut line.\n*/\n# Act one\n\n= She waits for news.\n\nThe kettle sings.";
    const els = parseFountain(src);
    expect(els.map((e) => [e.t, e.s])).toEqual([
      ["slug", "INT. A - DAY"],
      ["act", "She waits."],
      ["act", "The kettle sings."],
    ]);
    expect(els[2].line).toBe(13);
  });

  it("an all-caps line with nothing after it is action, not a character", () => {
    expect(parseFountain("INT. A - DAY\n\nBOOM.\n\nQuiet.").map((e) => e.t)).toEqual(["slug", "act", "act"]);
  });

  it("pageCount", () => {
    expect(pageCount("")).toBe(0);
    const page = Array.from({ length: 28 }, () => "x".repeat(50)).join("\n\n");
    expect(pageCount(page)).toBeCloseTo(1, 1);
    expect(pageCount(`${"y".repeat(122)}\n\n`.repeat(28))).toBeGreaterThan(1.4);
  });
});

describe("pageCountOf", () => {
  it("counts pages from parsed elements the same way pageCount does from text", () => {
    const src = "INT. GLASSWORKS - MORNING\n\nThe furnace ticks.\n\nBRAM\nCold again.\n\nEXT. HARBOR - NIGHT\n\nSnow on the boats.\n".repeat(40);
    expect(pageCountOf(parseFountain(src))).toBe(pageCount(src));
  });
});
