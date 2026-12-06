import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRESETS } from "../storage/layout";
import { storeData } from "../test/tauri";
import { addRecent, loadLook, loadRecent, loadTemplates, removeRecent, saveLook, saveTemplate } from "./settings";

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
});
