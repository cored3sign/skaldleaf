import { describe, expect, it } from "vitest";
import { story } from "../test/momentum";
import { EMBLEMS, emblemFor, pickEmblem } from "./emblems";

describe("story drawings", () => {
  it("has about forty drawings, each with a unique id, a label, keywords and lines", () => {
    expect(EMBLEMS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(EMBLEMS.map((e) => e.id)).size).toBe(EMBLEMS.length);
    for (const e of EMBLEMS) {
      expect(e.label).toMatch(/^[A-Z]/);
      expect(e.paths.length).toBeGreaterThan(0);
    }
  });

  it("picks from the title first, including a word inside a title word", () => {
    expect(pickEmblem(story({ title: "The Lighthouse Ledger", logline: "A by-the-book harbor clerk finds a ship logged as arrived." }))).toBe("lighthouse");
    expect(pickEmblem(story({ title: "Saltglass", logline: "Two rival glassblowers in a fading harbor town share a furnace." }))).toBe("vase");
    expect(pickEmblem(story({ title: "Lanternfall", format: "game" }))).toBe("lantern");
  });

  it("weighs the logline over the genre and tone", () => {
    expect(pickEmblem(story({ title: "Untitled", logline: "A robot raises a child alone.", genre: "Romance" }))).toBe("robot");
    expect(pickEmblem(story({ title: "Untitled", logline: "Nothing to see.", genre: "Romance" }))).toBe("heart");
  });

  it("counts each word once, however many keywords share its stem", () => {
    expect(pickEmblem(story({ title: "Inside the Simulation", logline: "Researchers confirm the harbor is a simulation." }))).toBe("cube");
  });

  it("falls back to the format's own drawing", () => {
    expect(pickEmblem(story({ title: "Untitled", format: "film" }))).toBe("clapper");
    expect(pickEmblem(story({ title: "Untitled", format: "book", form: "Novel" }))).toBe("book");
    expect(pickEmblem(story({ title: "Untitled", format: "game", form: "Narrative adventure" }))).toBe("dice");
  });

  it("a chosen drawing wins", () => {
    const lighthouse = story({ title: "The Lighthouse Ledger" });
    expect(emblemFor({ ...lighthouse, emblem: "ship" }).id).toBe("ship");
    expect(emblemFor(lighthouse).id).toBe("lighthouse");
  });
});
