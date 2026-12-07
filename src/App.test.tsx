import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { MemoryFs } from "./storage/fs";
import { sampleConfig, sampleFiles, sampleWorld } from "./test/sampleVault";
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

  it("moves between the atlas views from the top bar", async () => {
    const user = userEvent.setup();
    render(<App fs={new MemoryFs(sampleFiles())} config={sampleConfig()} />);
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(screen.getByRole("button", { name: "Stories" })).toHaveAttribute("aria-current", "page");
    await user.click(within(nav).getByRole("button", { name: "Library" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Library" })).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: "Universes" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Universes" })).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: "Guide" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Field guide" })).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: "Stories" }));
    expect(await screen.findByRole("heading", { name: "Your stories" })).toBeInTheDocument();
  });

  it("every top-level view renders with the sample world", async () => {
    const user = userEvent.setup();
    render(<App fs={new MemoryFs(sampleWorld())} config={sampleConfig()} />);
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(await screen.findByRole("button", { name: "Open The Lighthouse Ledger" })).toHaveTextContent("4%");

    await user.click(within(nav).getByRole("button", { name: "Library" }));
    expect(await screen.findByRole("article", { name: "The Smiling Auditor" })).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: "Universes" }));
    expect(await screen.findByRole("button", { name: "The Tidewarden" })).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: "Guide" }));
    expect(await screen.findByRole("heading", { name: "How a script reaches the screen" })).toBeInTheDocument();

    await user.click(within(nav).getByRole("button", { name: "Stories" }));
    await user.click(await screen.findByRole("button", { name: "Open The Lighthouse Ledger" }));
    expect(await screen.findByText("A ship logged before it exists")).toBeInTheDocument();
    const sections = screen.getByRole("navigation", { name: "The Lighthouse Ledger sections" });
    const visit = async (name: RegExp, sees: string) => {
      await user.click(within(sections).getByRole("button", { name }));
      expect(await screen.findAllByText(sees)).not.toHaveLength(0);
    };
    await visit(/^Story bible/, "What do you owe the record, and what do you owe what's actually in front of you?");
    await visit(/^Characters 3/, "Wren Halloway");
    await visit(/^Plotlines 2/, "The ledger mystery");
    await visit(/^Scenes 3/, "The early entry");
    await visit(/^Draft/, "That can't be right.");
    await visit(/^Versions 0/, "No versions yet. In the Draft, choose Save a version after each pass.");
    await visit(/^Project notes 2/, "Abel needs one scene where he's wrong.");
    await visit(/^Pipeline checklist/, "Write the logline");
    await visit(/^Submissions/, "Harbor Film Lab");
  });

  it("Switch vault saves the draft's last keystrokes before the vault closes", async () => {
    const DRAFT = "Stories/Saltglass/Saltglass.fountain";
    const fs = new MemoryFs({ ...sampleFiles(), [DRAFT]: "INT. GLASSWORKS - MORNING\n" });
    let atClose: string | undefined;
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "vault_close") atClose = fs.files[DRAFT];
      return undefined;
    });
    const user = userEvent.setup();
    render(<App fs={fs} config={sampleConfig()} />);
    await user.click(await screen.findByRole("button", { name: "Open Saltglass" }));
    await user.click(await screen.findByRole("button", { name: /^Draft/ }));
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    fireEvent.change(box, { target: { value: "INT. GLASSWORKS - MORNING\n\nLast words." } });
    await user.click(screen.getByRole("button", { name: "Switch vault" }));
    await vi.waitFor(() => expect(atClose).toBeDefined());
    expect(atClose).toBe("INT. GLASSWORKS - MORNING\n\nLast words.");
    vi.mocked(invoke).mockReset();
  });
});
