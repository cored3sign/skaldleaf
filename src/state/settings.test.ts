import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRESETS } from "../storage/layout";
import { storeData } from "../test/tauri";
import { addRecent, loadHabit, loadLook, loadOpinionOn, loadRecent, loadSnapshot, loadTemplates, removeRecent, saveHabit, saveLook, saveOpinionOn, saveSnapshot, saveTemplate } from "./settings";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

beforeEach(() => storeData.clear());

describe("settings", () => {
  it("keeps recent vaults most recent first, without repeats, at most 8", async () => {
    expect(await loadRecent()).toEqual([]);
    for (let i = 1; i <= 9; i++) await addRecent(`/tmp/v${i}`);
    await addRecent("/tmp/v5");
    const recent = await loadRecent();
    expect(recent).toHaveLength(8);
    expect(recent.slice(0, 3)).toEqual(["/tmp/v5", "/tmp/v9", "/tmp/v8"]);
    expect(recent).not.toContain("/tmp/v1");
    await removeRecent("/tmp/v9");
    expect(await loadRecent()).not.toContain("/tmp/v9");
  });

  it("saves templates by name", async () => {
    expect(await loadTemplates()).toEqual({});
    await saveTemplate("Screenplays", PRESETS.byType);
    expect(await loadTemplates()).toEqual({ Screenplays: PRESETS.byType });
  });

  it("remembers the atlas look, defaulting to day and full motion", async () => {
    expect(await loadLook()).toEqual({ theme: "day", motion: "full" });
    await saveLook({ theme: "night", motion: "calm" });
    expect(await loadLook()).toEqual({ theme: "night", motion: "calm" });
    storeData.set("look", { theme: "sepia", motion: 3 });
    expect(await loadLook()).toEqual({ theme: "day", motion: "full" });
  });

  it("keeps a snapshot and a habit per vault", async () => {
    expect(await loadSnapshot("/v/a")).toBeNull();
    const snap = { Saltglass: { title: "Saltglass", format: "film" as const, tasks: {}, facts: { words: 1, pages: 0, ended: false, titlePage: false, characters: 0, named: 0, withWant: 0, withNeed: 0, scenes: 0, plotlines: 0, synopsisWords: 0, landmarks: 0, submissions: 0, versions: 0 }, synopsis: false, logline: false } };
    await saveSnapshot("/v/a", snap);
    await saveSnapshot("/v/b", {});
    expect(await loadSnapshot("/v/a")).toEqual(snap);
    expect(await loadSnapshot("/v/b")).toEqual({});
    expect(await loadHabit("/v/a")).toBeNull();
    await saveHabit("/v/a", { n: 3, unit: "pages" });
    expect(await loadHabit("/v/a")).toEqual({ n: 3, unit: "pages" });
    expect(await loadHabit("/v/b")).toBeNull();
    await saveHabit("/v/a", null);
    expect(await loadHabit("/v/a")).toBeNull();
  });

  it("keeps the second opinion off until turned on", async () => {
    expect(await loadOpinionOn()).toBe(false);
    await saveOpinionOn(true);
    expect(await loadOpinionOn()).toBe(true);
  });
});
