import { describe, expect, it } from "vitest";
import type { Universe } from "../storage/universes";
import { layoutMap, MAP_H, MAP_W } from "./universeMap";

const uni = (n: number): Universe => ({
  title: "U",
  path: "Universes/U.md",
  about: "",
  stories: Array.from({ length: n }, (_, i) => `Story ${i + 1}`),
  entries: [
    { title: "Both", kind: "character", lore: "", appears: { "Story 1": "Linked", [`Story ${n}`]: "Linked" }, index: 0 },
    { title: "One", kind: "place", lore: "", appears: { "Story 1": "Linked" }, index: 1 },
    { title: "Stray", kind: "event", lore: "", appears: { Elsewhere: "Linked" }, index: 2 },
  ],
});

describe("layoutMap", () => {
  it("layoutMap is deterministic and territories don't overlap", () => {
    for (let n = 1; n <= 12; n++) {
      const a = layoutMap(uni(n), []);
      expect(layoutMap(uni(n), [])).toEqual(a);
      expect(a.territories).toHaveLength(n + 1);
      for (const t of a.territories) {
        expect(t.cx - t.r).toBeGreaterThanOrEqual(0);
        expect(t.cy - t.r).toBeGreaterThanOrEqual(0);
        expect(t.cx + t.r).toBeLessThanOrEqual(MAP_W);
        expect(t.cy + t.r).toBeLessThanOrEqual(MAP_H);
        expect(t.d).toMatch(/^M [\d.]+ [\d.]+ C .*Z$/);
      }
      for (const [i, p] of a.territories.entries())
        for (const q of a.territories.slice(i + 1)) expect(Math.hypot(p.cx - q.cx, p.cy - q.cy)).toBeGreaterThanOrEqual(p.r + q.r);
    }
  });

  it("places markers between the stories they join and draws one road per appearance", () => {
    const m = layoutMap(uni(4), []);
    const both = m.markers.find((x) => x.title === "Both")!;
    const [s1, s4] = ["Story 1", "Story 4"].map((s) => m.territories.find((t) => t.story === s)!);
    expect(Math.hypot(both.x - (s1.cx + s4.cx) / 2, both.y - (s1.cy + s4.cy) / 2)).toBeLessThan(60);
    expect(m.roads.map((r) => `${r.marker}>${r.story}`)).toEqual(["0>Story 1", "0>Story 4", "1>Story 1", "2>Elsewhere"]);
    for (const r of m.roads) expect(r.d).toMatch(/^M [\d.-]+ [\d.-]+ Q [\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+$/);
    for (const k of m.markers) {
      expect(k.x).toBeGreaterThan(0);
      expect(k.x).toBeLessThan(MAP_W);
      expect(k.y).toBeGreaterThan(0);
      expect(k.y).toBeLessThan(MAP_H);
    }
    for (const [i, p] of m.markers.entries()) for (const q of m.markers.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(36);
  });
});
