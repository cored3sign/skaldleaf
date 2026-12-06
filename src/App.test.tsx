import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { MemoryFs } from "./storage/fs";
import { sampleConfig, sampleFiles } from "./test/sampleVault";
import { TopBar } from "./ui/TopBar";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("./test/tauri")).MemoryStore }));

describe("App shell", () => {
  it("renders the Skaldleaf top bar", () => {
    render(<TopBar />);
    expect(screen.getByRole("img", { name: "Skaldleaf" })).toBeInTheDocument();
  });

  it("opens a story from the gallery and returns", async () => {
    const user = userEvent.setup();
    render(<App fs={new MemoryFs(sampleFiles())} config={sampleConfig()} />);
    await user.click(await screen.findByRole("button", { name: "Open Lanternfall" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Lanternfall" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All stories" }));
    expect(await screen.findByRole("heading", { name: "Your stories" })).toBeInTheDocument();
  });
});
