import { describe, expect, it } from "vitest";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { MemoryFs } from "./fs";
import { createUniverse, linkStory, loadUniverses, saveEntry } from "./universes";

const L = sampleConfig().layout;
const UNI = `---
skaldleaf: universe
title: The Lamplit Coast
stories:
  - Saltglass
  - Lanternfall
---
A coast where every harbor keeps its own light.

## The Lamplighter
- kind: character
- in Saltglass: Linked · cameo
- in Lanternfall: Linked · lead

Walks the coast relighting lamps; nobody remembers hiring her.

## The Long Dark
- kind: event
- in Lanternfall: Inciting incident

The night every lamp went out.

## Odd one
- kind: weather

Something else.
`;

const setup = (extra: Record<string, string> = {}) => new MemoryFs({ ...sampleFiles(), "Universes/The Lamplit Coast.md": UNI, "Universes/Not a universe.md": "Just a note.\n", ...extra });

describe("universes", () => {
  it("loads entries with kinds and appearances", async () => {
    const [u, ...rest] = await loadUniverses(setup(), L);
    expect(rest).toEqual([]);
    expect(u).toMatchObject({ title: "The Lamplit Coast", path: "Universes/The Lamplit Coast.md", stories: ["Saltglass", "Lanternfall"], about: "A coast where every harbor keeps its own light." });
    expect(u.entries).toMatchObject([
      { title: "The Lamplighter", kind: "character", lore: "Walks the coast relighting lamps; nobody remembers hiring her.", appears: { Saltglass: "Linked · cameo", Lanternfall: "Linked · lead" }, index: 0 },
      { title: "The Long Dark", kind: "event", lore: "The night every lamp went out.", appears: { Lanternfall: "Inciting incident" }, index: 1 },
      { title: "Odd one", kind: "lore", lore: "Something else.", appears: {}, index: 2 },
    ]);
  });

  it("saveEntry appends and edits entries", async () => {
    const fs = setup();
    const [u] = await loadUniverses(fs, L);
    await saveEntry(fs, u, null, { title: "Harbor Rule", kind: "lore", lore: "A lit lamp is never refused.", appears: { Saltglass: "Linked" } });
    expect(fs.files[u.path]).toContain("## Harbor Rule\n\n- kind: lore\n- in Saltglass: Linked\n\nA lit lamp is never refused.\n");
    await saveEntry(fs, u, 1, { ...u.entries[1], appears: { ...u.entries[1].appears, Saltglass: "Mentioned" } });
    expect(fs.files[u.path]).toContain("## The Long Dark\n\n- kind: event\n- in Lanternfall: Inciting incident\n- in Saltglass: Mentioned\n\nThe night every lamp went out.\n\n## Odd one");
  });

  it("creates a universe and links a story", async () => {
    const fs = setup();
    const u = await createUniverse(fs, L, "Glass Weather", ["Saltglass"]);
    expect(fs.files["Universes/Glass Weather.md"]).toMatch(/^---\nskaldleaf: universe\ntitle: Glass Weather\nstories:\n  - Saltglass\n/);
    await linkStory(fs, u, "Lanternfall");
    const again = (await loadUniverses(fs, L)).find((x) => x.title === "Glass Weather")!;
    expect(again.stories).toEqual(["Saltglass", "Lanternfall"]);
    await expect(createUniverse(fs, L, "Glass Weather", [])).rejects.toThrow();
  });
});
