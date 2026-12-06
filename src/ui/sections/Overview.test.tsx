import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultProvider } from "../../state/VaultContext";
import { MemoryFs } from "../../storage/fs";
import { sampleConfig, sampleFiles } from "../../test/sampleVault";
import { storeData } from "../../test/tauri";
import { ProjectShell } from "../ProjectShell";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../../test/tauri")).MemoryStore }));

const SALTGLASS = "Stories/Saltglass/Saltglass.md";
beforeEach(() => storeData.clear());

function renderShell(files = sampleFiles()) {
  const fs = new MemoryFs(files);
  render(
    <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
      <ProjectShell storyKey="Saltglass" onBack={() => {}} />
    </VaultProvider>,
  );
  return { fs, user: userEvent.setup() };
}

describe("overview and bible", () => {
  it("editing the synopsis saves only that section", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS].replace("## Notes\n", "## Notes\n\nKeep the cold.\n");
    const { fs, user } = renderShell(files);
    await user.click(await screen.findByRole("button", { name: "Edit synopsis" }));
    await user.type(screen.getByLabelText("Synopsis"), "Two rivals share a furnace.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Two rivals share a furnace.")).toBeInTheDocument();
    expect(fs.writes).toEqual([SALTGLASS]);
    expect(fs.files[SALTGLASS]).toContain("## Synopsis\n\nTwo rivals share a furnace.\n\n## Notes\n\nKeep the cold.\n");
    expect(fs.files[SALTGLASS]).toContain("stage: 3\n");
  });

  it("shows landmarks, the sub line and the imported note", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS]
      .replace("created:", "genre: Drama\ntone: Wry\ncomps: Local Hero\nimported_from: notes/salt.md\ncreated:")
      .replace("## Notes\n", "## Landmarks\n\n- The furnace cracks\n- First snow\n\n## Notes\n\n## Imported\n\nOld idea text.\n");
    renderShell(files);
    expect(await screen.findByText("The furnace cracks")).toBeInTheDocument();
    expect(screen.getByText("First snow")).toBeInTheDocument();
    expect(screen.getByText("TV pilot · Film & TV · Drama · Wry · Comparable: Local Hero")).toBeInTheDocument();
    expect(screen.getByText("Old idea text.")).toBeInTheDocument();
  });

  it("bible adds a Theme section on first use", async () => {
    const { fs, user } = renderShell();
    await user.click(await screen.findByRole("button", { name: "Story bible" }));
    await user.click(screen.getByRole("button", { name: "Add Theme" }));
    await user.type(screen.getByLabelText("Theme"), "Trust is earned in winter.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Trust is earned in winter.")).toBeInTheDocument();
    const bible = fs.files["Stories/Saltglass/Bible.md"];
    expect(bible).toMatch(/^---\nskaldleaf: bible\nstory: Saltglass\n---\n/);
    expect(bible).toContain("## Theme\n\nTrust is earned in winter.\n");
    expect(screen.queryByRole("button", { name: "Add Theme" })).not.toBeInTheDocument();
  });

  it("bible edits an existing section", async () => {
    const files = { ...sampleFiles(), "Stories/Saltglass/Bible.md": "---\nskaldleaf: bible\nstory: Saltglass\n---\n## World\n\nOne furnace.\n\n## Theme\n\nTrust.\n" };
    const { fs, user } = renderShell(files);
    await user.click(await screen.findByRole("button", { name: "Story bible" }));
    await user.click(await screen.findByRole("button", { name: "Edit World" }));
    const box = screen.getByLabelText("World");
    await user.clear(box);
    await user.type(box, "Two furnaces, one fuel.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Two furnaces, one fuel.")).toBeInTheDocument();
    expect(fs.files["Stories/Saltglass/Bible.md"]).toContain("## World\n\nTwo furnaces, one fuel.\n\n## Theme\n\nTrust.\n");
  });
});
