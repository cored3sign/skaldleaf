import { describe, expect, it } from "vitest";
import { facts, story } from "../test/momentum";
import { outsideCredit, takeSnapshot } from "./snapshot";

const S = "(written outside Skaldleaf)";
const snap = (f = {}, s = {}) => takeSnapshot([story(s)], { Saltglass: facts(f) });

describe("credit for work done elsewhere", () => {
  it("credits nothing the first time", () => {
    expect(outsideCredit(null, snap({ pages: 30 }), "2026-12-06")).toEqual([]);
  });

  it("credits new pages with their words", () => {
    expect(outsideCredit(snap({ pages: 10.4, words: 2000 }), snap({ pages: 16.6, words: 3450 }), "2026-12-06")).toEqual([{ date: "2026-12-06", story: "Saltglass", text: `1450 new draft words, 6 new draft pages ${S}` }]);
  });

  it("credits 50 or more words when the pages haven't turned", () => {
    expect(outsideCredit(snap({ words: 100 }), snap({ words: 220 }), "2026-12-06").map((e) => e.text)).toEqual([`120 new draft words ${S}`]);
    expect(outsideCredit(snap({ words: 100 }), snap({ words: 149 }), "2026-12-06")).toEqual([]);
  });

  it("credits cards, characters, plotlines, a synopsis, a logline and ticked tasks", () => {
    const before = snap();
    const after = snap({ scenes: 2, characters: 1, plotlines: 1, synopsisWords: 80 }, { logline: "A glassblower", tasks: { logline: "done", title: "doing" } });
    expect(outsideCredit(before, after, "2026-12-06").map((e) => e.text)).toEqual([
      `2 new scene cards ${S}`,
      `1 new character ${S}`,
      `1 new plotline ${S}`,
      `Synopsis written ${S}`,
      `Logline written ${S}`,
      `Task done: Write the logline ${S}`,
    ]);
  });

  it("ignores decreases, new stories and removed stories", () => {
    expect(outsideCredit(snap({ scenes: 5, words: 900, pages: 4 }), snap({ scenes: 1 }), "2026-12-06")).toEqual([]);
    expect(outsideCredit({}, snap({ scenes: 4 }), "2026-12-06")).toEqual([]);
    expect(outsideCredit(snap({ scenes: 4 }), {}, "2026-12-06")).toEqual([]);
  });
});
