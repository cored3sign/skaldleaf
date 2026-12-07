import { describe, expect, it, vi } from "vitest";
import { registerFlush } from "./pending";
import { handleQuitRequest } from "./quit";

describe("quitting", () => {
  it("saves everything pending before telling the app it may quit", async () => {
    const order: string[] = [];
    const off = registerFlush(async () => {
      await new Promise((r) => setTimeout(r, 10));
      order.push("draft saved");
    });
    const invoke = vi.fn(async (cmd: string) => {
      order.push(cmd);
    });
    await handleQuitRequest(invoke);
    off();
    expect(order).toEqual(["draft saved", "app_quit"]);
  });

  it("still quits when a save fails", async () => {
    const off = registerFlush(async () => {
      throw new Error("disk full");
    });
    const invoke = vi.fn(async () => undefined);
    await handleQuitRequest(invoke);
    off();
    expect(invoke).toHaveBeenCalledWith("app_quit");
  });
});
