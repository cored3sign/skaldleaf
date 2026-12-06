import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { Gallery } from "./Gallery";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

beforeEach(() => storeData.clear());

function renderGallery(files: Record<string, string> = sampleFiles()) {
  const fs = new MemoryFs(files);
  const onOpen = vi.fn();
  render(
    <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
      <Gallery onOpen={onOpen} />
    </VaultProvider>,
  );
  return { fs, onOpen, user: userEvent.setup() };
}

describe("gallery", () => {
  it("lists sample stories with stage names", async () => {
    const { onOpen, user } = renderGallery();
    expect(screen.getByRole("heading", { name: "Your stories" })).toBeInTheDocument();
    const card = await screen.findByRole("button", { name: "Open Saltglass" });
    expect(card).toHaveTextContent("Stage 3 · Structure & treatment");
    expect(card).toHaveTextContent("TV pilot");
    expect(screen.getByRole("button", { name: "Open Lanternfall" })).toHaveTextContent("Stage 1 · Concept");
    for (const chip of ["All 3", "Film & TV 2", "Books 0", "Games 1"]) expect(screen.getByRole("button", { name: chip })).toBeInTheDocument();
    await user.click(card);
    expect(onOpen).toHaveBeenCalledWith("Saltglass");
  });

  it("filters by format", async () => {
    const { user } = renderGallery();
    await screen.findByRole("button", { name: "Open Saltglass" });
    const games = screen.getByRole("button", { name: "Games 1" });
    await user.click(games);
    expect(games).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Open Lanternfall" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open Saltglass" })).not.toBeInTheDocument();
  });

  it("creates a story", async () => {
    const { fs, user } = renderGallery();
    await screen.findByRole("button", { name: "Open Saltglass" });
    await user.click(screen.getByRole("button", { name: "Start a story" }));
    const dialog = screen.getByRole("dialog", { name: "Start a story" });
    await user.type(within(dialog).getByLabelText("Title"), "Tin Crown");
    await user.click(within(dialog).getByRole("radio", { name: "Books" }));
    await user.selectOptions(within(dialog).getByLabelText("Form"), "Novella");
    await user.type(within(dialog).getByLabelText("Logline"), "A carnival queen loses her crown to a stranger.");
    await user.click(within(dialog).getByRole("button", { name: "Start story" }));
    const card = await screen.findByRole("button", { name: "Open Tin Crown" });
    expect(card).toHaveTextContent("Stage 1 · Premise");
    expect(card).toHaveTextContent("Novella");
    expect(fs.writes).toEqual(["Stories/Tin Crown/Tin Crown.md"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("start story needs a title", async () => {
    const { user } = renderGallery();
    await user.click(screen.getByRole("button", { name: "Start a story" }));
    expect(screen.getByRole("button", { name: "Start story" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows problems banner", async () => {
    renderGallery({ ...sampleFiles(), "Stories/Broken/Broken.md": "---\ntitle: [\n---\n" });
    expect(await screen.findByText("1 file couldn't be read as stories.")).toBeInTheDocument();
    expect(screen.getByText("Stories/Broken/Broken.md")).toBeInTheDocument();
  });

  it("shows the empty state", async () => {
    renderGallery({ ".skaldleaf/vault.json": JSON.stringify(sampleConfig()) });
    expect(await screen.findByText("No stories yet. Start one, or import files you already have.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import files" })).toBeInTheDocument();
  });
});
