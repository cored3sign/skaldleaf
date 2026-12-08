import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MomentumProvider } from "../state/MomentumContext";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { Library } from "./Library";
import { ToastProvider } from "./Toast";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

const LIB = "---\nskaldleaf: library\nkind: Characters\n---\n## The Smiling Auditor\n- role: Antagonist\n\nA pleasant official who treats every person as a line item.\n\n### On the page\n\n- **Look:** Pressed coat\n";
const USES = "---\nskaldleaf: characters\nstory: The Lighthouse Ledger\n---\n## Inspector Vell\n- instance_of: Library/Characters#The Smiling Auditor\n";

beforeEach(() => storeData.clear());

function renderLibrary(extra: Record<string, string> = {}) {
  const fs = new MemoryFs({ ...sampleFiles(), "Library/Characters.md": LIB, "Stories/The Lighthouse Ledger/Characters.md": USES, ...extra });
  render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <MomentumProvider>
          <Library />
        </MomentumProvider>
      </VaultProvider>
    </ToastProvider>,
  );
  return { fs, user: userEvent.setup() };
}

describe("library view", () => {
  it("shows the four kinds with usage", async () => {
    renderLibrary();
    const item = await screen.findByRole("article", { name: "The Smiling Auditor" });
    expect(item).toHaveTextContent("A pleasant official");
    expect(await within(item).findByText("Used in 1 story")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent?.replace(/\d+$/, "").trim())).toEqual(["Characters", "Plot devices", "Scenes", "Dialogue", "Themes & symbols"]);
  });

  it("says which stories an item was gathered from", async () => {
    renderLibrary({ "Library/Themes & symbols.md": "---\nskaldleaf: library\nkind: Themes & symbols\n---\n## The record that lies\n\n- seen_in: Saltglass, The Lighthouse Ledger\n\nA written record that can't be trusted.\n" });
    const theme = await screen.findByRole("article", { name: "The record that lies" });
    expect(within(theme).getByText("Seen in 2 stories")).toHaveAttribute("title", "Saltglass, The Lighthouse Ledger");
    expect(within(theme).getByText("Not used yet")).toBeInTheDocument();
  });

  it("pulls an item into a story", async () => {
    const { fs, user } = renderLibrary();
    const item = await screen.findByRole("article", { name: "The Smiling Auditor" });
    await user.click(within(item).getByRole("button", { name: "Pull into a story" }));
    await user.selectOptions(within(item).getByLabelText("Story"), "Saltglass");
    await user.click(within(item).getByRole("button", { name: "Pull" }));
    await vi.waitFor(() => expect(fs.files["Stories/Saltglass/Characters.md"]).toContain("- instance_of: Library/Characters#The Smiling Auditor"));
    expect(await within(item).findByText("Used in 2 stories")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Pulled The Smiling Auditor into Saltglass.");
  });

  it("adds an item to a kind's file", async () => {
    const { fs, user } = renderLibrary();
    await user.click(await screen.findByRole("button", { name: "Add to Plot devices" }));
    await user.type(screen.getByLabelText("Title"), "The Ticking Deadline");
    await user.type(screen.getByLabelText("Description"), "A clock that forces choices.");
    await user.click(screen.getByRole("button", { name: "Save to library" }));
    expect(await screen.findByRole("article", { name: "The Ticking Deadline" })).toHaveTextContent("Not used yet");
    expect(fs.files["Library/Plot devices.md"]).toBe("---\nskaldleaf: library\nkind: Plot devices\n---\n\n## The Ticking Deadline\n\nA clock that forces choices.\n");
  });

  it("edits an item's rows", async () => {
    const { fs, user } = renderLibrary();
    const item = await screen.findByRole("article", { name: "The Smiling Auditor" });
    await user.click(within(item).getByRole("button", { name: "Edit The Smiling Auditor" }));
    const page = screen.getByLabelText("On the page");
    expect(page).toHaveValue("Look: Pressed coat");
    await user.clear(page);
    await user.type(page, "Look: Grey coat{Enter}Voice: Clipped");
    await user.click(screen.getByRole("button", { name: "Save to library" }));
    await vi.waitFor(() => expect(fs.files["Library/Characters.md"]).toContain("- **Look:** Grey coat\n- **Voice:** Clipped\n"));
    expect(fs.files["Library/Characters.md"]).toContain("- role: Antagonist\n");
  });

  it("renaming an item keeps the stories that use it linked", async () => {
    const { fs, user } = renderLibrary();
    const item = await screen.findByRole("article", { name: "The Smiling Auditor" });
    await user.click(within(item).getByRole("button", { name: "Edit The Smiling Auditor" }));
    const title = screen.getByLabelText("Title");
    await user.clear(title);
    await user.type(title, "The Grinning Auditor");
    await user.click(screen.getByRole("button", { name: "Save to library" }));
    const renamed = await screen.findByRole("article", { name: "The Grinning Auditor" });
    expect(await within(renamed).findByText("Used in 1 story")).toBeInTheDocument();
    expect(fs.files["Stories/The Lighthouse Ledger/Characters.md"]).toBe(USES.replace("#The Smiling Auditor", "#The Grinning Auditor"));
    expect(screen.getByRole("status")).toHaveTextContent("Renamed to The Grinning Auditor. 1 linked copy follows the new name.");
  });

  it("says a scene arrives as a copy", async () => {
    const SCENES = "---\nskaldleaf: library\nkind: Scenes\n---\n## The stairwell argument\n\nTwo people, one exit.\n";
    const { fs, user } = renderLibrary({ "Library/Scenes.md": SCENES });
    const item = await screen.findByRole("article", { name: "The stairwell argument" });
    await user.click(within(item).getByRole("button", { name: "Pull into a story" }));
    await user.selectOptions(within(item).getByLabelText("Story"), "Saltglass");
    await user.click(within(item).getByRole("button", { name: "Pull" }));
    await vi.waitFor(() => expect(fs.files["Stories/Saltglass/Scenes.md"]).toContain("## The stairwell argument"));
    expect(screen.getByRole("status")).toHaveTextContent("Copied The stairwell argument into Saltglass.");
  });
});
