import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { ProjectShell } from "./ProjectShell";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

const SALTGLASS = "Stories/Saltglass/Saltglass.md";
const SECTIONS = ["Overview", "Story bible", "Characters", "Plotlines", "Scenes", "Draft", "Versions", "Project notes", "Pipeline checklist", "Submissions"];

beforeEach(() => storeData.clear());

function renderShell(storyKey = "Saltglass", files = sampleFiles()) {
  const fs = new MemoryFs(files);
  const onBack = vi.fn();
  render(
    <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
      <ProjectShell storyKey={storyKey} onBack={onBack} />
    </VaultProvider>,
  );
  return { fs, onBack, user: userEvent.setup() };
}

describe("project shell", () => {
  it("shows the story header", async () => {
    renderShell();
    expect(await screen.findByRole("heading", { level: 1, name: "Saltglass" })).toBeInTheDocument();
    expect(screen.getAllByText("TV pilot · Film & TV").length).toBeGreaterThan(0);
    expect(screen.getByText("Stage 3 of 8: Structure & treatment")).toBeInTheDocument();
  });

  it("completes a stage", async () => {
    const { fs, user } = renderShell();
    await user.click(await screen.findByRole("button", { name: "Complete stage 3" }));
    expect(await screen.findByRole("button", { name: "Complete stage 4" })).toBeInTheDocument();
    expect(screen.getByText("Stage 4 of 8: First draft")).toBeInTheDocument();
    expect(fs.files[SALTGLASS]).toContain("\nstage: 4\n");
    expect(fs.writes).toEqual([SALTGLASS]);
  });

  it("hides the complete button at stage 8", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS].replace("stage: 3", "stage: 8");
    renderShell("Saltglass", files);
    expect(await screen.findByText("Stage 8 of 8: Send it out")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Complete stage/ })).not.toBeInTheDocument();
  });

  it("edits the logline", async () => {
    const { fs, user } = renderShell();
    const logline = await screen.findByLabelText("Logline");
    await user.click(logline);
    await user.tab();
    expect(fs.writes).toEqual([]);
    await user.clear(logline);
    await user.type(logline, "Two glassblowers share one furnace.");
    await user.tab();
    await vi.waitFor(() => expect(fs.writes).toEqual([SALTGLASS]));
    const text = fs.files[SALTGLASS];
    expect(text).toContain("logline: Two glassblowers share one furnace.\n");
    expect(text).toContain("form: TV pilot\n");
    expect(text).toContain("stage: 3\n");
    expect(text).toContain("created: 2026-12-05\n");
    expect(text).toContain("## Synopsis");
  });

  it("browsing sections writes nothing", async () => {
    const { fs, user } = renderShell();
    await screen.findByRole("heading", { level: 1, name: "Saltglass" });
    for (const name of SECTIONS) {
      const item = screen.getByRole("button", { name });
      await user.click(item);
      expect(item).toHaveAttribute("aria-current", "true");
      if (name !== "Overview") expect(screen.getByText(`${name} arrives in a later phase.`)).toBeInTheDocument();
    }
    expect(fs.writes).toEqual([]);
  });

  it("shows where an imported story came from", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS].replace("created:", "imported_from: Saltglass notes.md\ncreated:");
    renderShell("Saltglass", files);
    expect(await screen.findByText("Imported from Saltglass notes.md")).toBeInTheDocument();
  });

  it("back returns to gallery", async () => {
    const { onBack, user } = renderShell();
    await screen.findByRole("heading", { level: 1, name: "Saltglass" });
    await user.click(screen.getByRole("button", { name: "All stories" }));
    expect(onBack).toHaveBeenCalled();
  });

  it("a stage that can't be saved says so", async () => {
    const { fs, user } = renderShell();
    const button = await screen.findByRole("button", { name: "Complete stage 3" });
    delete fs.files[SALTGLASS];
    await user.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("Skaldleaf couldn't save the stage.");
    expect(screen.getByRole("button", { name: "Complete stage 3" })).toBeEnabled();
  });

  it("a logline that can't be saved says so and keeps the text", async () => {
    const { fs, user } = renderShell();
    const logline = await screen.findByLabelText("Logline");
    delete fs.files[SALTGLASS];
    await user.clear(logline);
    await user.type(logline, "Unsaved words");
    await user.tab();
    expect(await screen.findByRole("alert")).toHaveTextContent("Skaldleaf couldn't save the logline.");
    expect(logline).toHaveValue("Unsaved words");
  });
});
