import { describe, expect, it } from "vitest";
import { facts, story, words } from "../test/momentum";
import { readiness } from "./readiness";

const labels = (r: ReturnType<typeof readiness>) => r.map((x) => x.label);

describe("pitch readiness", () => {
  it("lists seven checks for film and six for books and games", () => {
    expect(labels(readiness(story({ form: "Feature film" }), facts()))).toEqual([
      "Logline of 15–45 words",
      "Synopsis of 150+ words",
      "Genre and tone",
      "Two or more comps",
      "Named characters with a want",
      "Draft of 85–125 pages",
      "A submission target",
    ]);
    expect(labels(readiness(story({ form: "TV pilot" }), facts()))).toContain("Draft of 25–65 pages");
    expect(labels(readiness(story({ form: "Short" }), facts()))).toContain("Draft of 1–40 pages");
    expect(readiness(story({ format: "book", form: "Novel" }), facts())).toHaveLength(6);
    expect(readiness(story({ format: "game", form: "Interactive fiction" }), facts())).toHaveLength(6);
  });

  it("checks each item", () => {
    const s = story({ form: "Feature film", logline: words(20), genre: "Drama", tone: "Warm", comps: "Local Hero meets The Others" });
    const f = facts({ synopsisWords: 150, named: 2, withWant: 1, pages: 96.4, submissions: 1 });
    expect(readiness(s, f).map((x) => x.ok)).toEqual([true, true, true, true, true, true, true]);
    const none = readiness(story({ logline: words(46) }), facts({ named: 2, pages: 30 }));
    expect(none.map((x) => x.ok)).toEqual([false, false, false, false, false, false, false]);
    expect(none[0].next).toBe("Trim the logline to 45 words or fewer.");
    expect(none[5].next).toBe("Your draft is about 30 pages; 85–125 is usual for a feature film.");
    expect(readiness(story(), facts())[5].next).toBe("Write the draft: 85–125 pages is usual for a feature film.");
    expect(readiness(story({ logline: words(3) }), facts())[0].next).toBe("Grow the logline to at least 15 words: who wants what, and what stands in the way.");
  });
});
