import { describe, expect, it } from "vitest";
import { parseLogbook } from "../domain/logbook";
import { weekSummary } from "../domain/week";
import { sampleWorld } from "./sampleVault";

describe("the sample world", () => {
  it("has a logbook the week panel can read", () => {
    const log = parseLogbook(sampleWorld()["Logbook.md"] ?? "");
    expect(log.length).toBeGreaterThanOrEqual(6);
    expect(weekSummary(log, "2026-12-04")).toMatchObject({ week: "2026-11-30", total: log.length });
    expect(weekSummary(log, "2026-12-04").steps).toBeGreaterThan(0);
  });
});
