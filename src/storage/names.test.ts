import { describe, expect, it } from "vitest";
import { safeName } from "./names";

describe("safeName", () => {
  it("sanitizes and de-duplicates", () => {
    expect(safeName("Night/Day: Part 1?", new Set())).toBe("Night-Day- Part 1");
    expect(safeName(".hidden", new Set())).toBe("hidden");
    expect(safeName("Saltglass", new Set(["Saltglass"]))).toBe("Saltglass 2");
    expect(safeName("Saltglass", new Set(["Saltglass", "Saltglass 2"]))).toBe("Saltglass 3");
    expect(safeName("", new Set())).toBe("Untitled");
    expect(safeName("   ", new Set())).toBe("Untitled");
  });

  it("treats names differing only by case as taken (macOS disks are case-insensitive)", () => {
    expect(safeName("saltglass", new Set(["Saltglass"]))).toBe("saltglass 2");
  });

  it("normalizes to NFC", () => {
    const composed = "Café Noir";
    expect(safeName("Café Noir", new Set())).toBe(composed);
    expect(safeName("Café Noir", new Set([composed]))).toBe("Café Noir 2");
  });

  it("limits length to 120 characters", () => {
    expect(safeName("x".repeat(300), new Set()).length).toBe(120);
  });
});

describe("vaultTarget", () => {
  it("adds the vault's folder unless the location already ends with it", async () => {
    const { vaultTarget } = await import("./names");
    expect(vaultTarget("/tmp/vaults", "Harbor Stories")).toBe("/tmp/vaults/Harbor Stories");
    expect(vaultTarget("/tmp/vaults///", "Harbor Stories")).toBe("/tmp/vaults/Harbor Stories");
    expect(vaultTarget("/tmp/Harbor Stories", "Harbor Stories")).toBe("/tmp/Harbor Stories");
    expect(vaultTarget("/tmp/harbor stories/", "Harbor Stories")).toBe("/tmp/harbor stories");
    expect(vaultTarget("~/Harbor: Stories", "Harbor: Stories")).toBe("~/Harbor: Stories");
    expect(vaultTarget("/", "Harbor Stories")).toBe("/Harbor Stories");
  });
});
