import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { ToastProvider } from "./Toast";
import { Universe } from "./Universe";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

const UNI = "---\nskaldleaf: universe\ntitle: The Lamplit Coast\nstories:\n  - Saltglass\n  - Lanternfall\n---\n## The Lamplighter\n- kind: character\n- in Saltglass: Linked · cameo\n- in Lanternfall: Linked · lead\n\nWalks the coast relighting lamps.\n";

beforeEach(() => storeData.clear());
afterEach(() => {
  delete document.body.dataset.motion;
});

function renderUniverse(files: Record<string, string> = { ...sampleFiles(), "Universes/The Lamplit Coast.md": UNI }) {
  const fs = new MemoryFs(files);
  const view = render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <Universe />
      </VaultProvider>
    </ToastProvider>,
  );
  return { fs, user: userEvent.setup(), ...view };
}

describe("universe view", () => {
  it("selecting a marker shows where it appears", async () => {
    const { user } = renderUniverse();
    await user.click(await screen.findByRole("button", { name: "The Lamplighter" }));
    const panel = screen.getByRole("complementary", { name: "Canon entry" });
    expect(within(panel).getByRole("heading", { name: "The Lamplighter" })).toBeInTheDocument();
    const rows = within(panel).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["SaltglassLinked · cameo", "LanternfallLinked · lead"]);
    expect(within(panel).getByText("Walks the coast relighting lamps.")).toBeInTheDocument();
  });

  it("full motion draws travelers along every road", async () => {
    const { container } = renderUniverse();
    await screen.findByRole("button", { name: "The Lamplighter" });
    expect(container.querySelectorAll(".road")).toHaveLength(2);
    expect(container.querySelectorAll(".traveler")).toHaveLength(2);
    expect(container.querySelectorAll("animateTransform").length).toBeGreaterThan(0);
  });

  it("calm mode renders no travelers", async () => {
    document.body.dataset.motion = "calm";
    const { container } = renderUniverse();
    await screen.findByRole("button", { name: "The Lamplighter" });
    expect(container.querySelectorAll(".road")).toHaveLength(2);
    expect(container.querySelectorAll(".traveler")).toHaveLength(0);
    expect(container.querySelectorAll("animateTransform, animateMotion")).toHaveLength(0);
  });

  it("adds an entry", async () => {
    const { fs, user } = renderUniverse();
    await user.click(await screen.findByRole("button", { name: "Add an entry" }));
    await user.type(screen.getByLabelText("Name"), "Harbor Rule");
    await user.selectOptions(screen.getByLabelText("Kind"), "lore");
    await user.type(screen.getByLabelText("Canon"), "A lit lamp is never refused.");
    await user.click(screen.getByRole("checkbox", { name: "Saltglass" }));
    await user.click(screen.getByRole("button", { name: "Save entry" }));
    expect(await screen.findByRole("button", { name: "Harbor Rule" })).toBeInTheDocument();
    expect(fs.files["Universes/The Lamplit Coast.md"]).toContain("## Harbor Rule\n\n- kind: lore\n- in Saltglass: Linked\n\nA lit lamp is never refused.\n");
  });

  it("creates a universe when there are none", async () => {
    const { fs, user } = renderUniverse(sampleFiles());
    expect(await screen.findByText(/No universes yet/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create a universe" }));
    await user.type(screen.getByLabelText("Universe name"), "Glass Weather");
    await user.click(screen.getByRole("checkbox", { name: "Saltglass" }));
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByRole("img", { name: "Map of Glass Weather" })).toBeInTheDocument();
    expect(fs.files["Universes/Glass Weather.md"]).toContain("stories:\n  - Saltglass\n");
  });
});
