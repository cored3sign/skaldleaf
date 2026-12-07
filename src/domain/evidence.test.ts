import { describe, expect, it } from "vitest";
import { facts, story, words } from "../test/momentum";
import { lookDone } from "./evidence";

const film = (over = {}) => story({ format: "film", ...over });

describe("tasks that look done", () => {
  it("logline at 15 words, not 14", () => {
    expect(lookDone(film({ logline: words(14) }), facts())).not.toContain("logline");
    expect(lookDone(film({ logline: words(15) }), facts())).toContain("logline");
    expect(lookDone(story({ format: "book", logline: words(15) }), facts())).toContain("premise");
    expect(lookDone(story({ format: "game", logline: words(15) }), facts())).toContain("hook");
  });

  it("synopsis at 150 words", () => {
    expect(lookDone(film(), facts({ synopsisWords: 149 }))).not.toContain("synopsis");
    expect(lookDone(film(), facts({ synopsisWords: 150 }))).toContain("synopsis");
    expect(lookDone(story({ format: "book" }), facts({ synopsisWords: 150 }))).toContain("synopsis2");
  });

  it("genre needs tone too", () => {
    expect(lookDone(film({ genre: "Drama" }), facts())).not.toContain("genre");
    expect(lookDone(film({ genre: "Drama", tone: "Warm" }), facts())).toContain("genre");
    expect(lookDone(story({ format: "book", genre: "Drama", tone: "Warm" }), facts())).toContain("category");
  });

  it("two comps", () => {
    expect(lookDone(film({ comps: "Local Hero" }), facts())).not.toContain("comps");
    expect(lookDone(film({ comps: "Local Hero meets The Others" }), facts())).toContain("comps");
    expect(lookDone(story({ format: "book", comps: "A, B" }), facts())).toContain("bookcomps");
  });

  it("two named characters, and two with want and need for bios", () => {
    expect(lookDone(film(), facts({ named: 1 }))).not.toContain("names");
    expect(lookDone(film(), facts({ named: 2 }))).toContain("names");
    expect(lookDone(story({ format: "book" }), facts({ named: 2 }))).toContain("cast");
    expect(lookDone(story({ format: "game" }), facts({ named: 2 }))).toContain("gamecast");
    expect(lookDone(film(), facts({ withWant: 2, withNeed: 1 }))).not.toContain("bios");
    expect(lookDone(film(), facts({ withWant: 2, withNeed: 2 }))).toContain("bios");
  });

  it("twenty scene cards for an outline", () => {
    expect(lookDone(film(), facts({ scenes: 19 }))).not.toContain("outline");
    expect(lookDone(film(), facts({ scenes: 20 }))).toContain("outline");
    expect(lookDone(story({ format: "book" }), facts({ scenes: 20 }))).toContain("chapters");
  });

  it("a finished draft and a title page", () => {
    expect(lookDone(film(), facts({ ended: true, titlePage: true }))).toEqual(expect.arrayContaining(["write", "titlepage"]));
    expect(lookDone(film(), facts())).toEqual([]);
  });

  it("a submission target", () => {
    expect(lookDone(film(), facts({ submissions: 1 }))).toContain("targets");
    expect(lookDone(story({ format: "book" }), facts({ submissions: 1 }))).toContain("agentlist");
    expect(lookDone(story({ format: "game" }), facts({ submissions: 1 }))).toContain("targets2");
  });

  it("never suggests a task already done", () => {
    expect(lookDone(film({ logline: words(20), tasks: { logline: "done" } }), facts())).not.toContain("logline");
    expect(lookDone(film({ logline: words(20), tasks: { logline: "doing" } }), facts())).toContain("logline");
  });
});
