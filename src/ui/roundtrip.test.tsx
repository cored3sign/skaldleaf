// Final-review fixes in the views: hand-written content survives an edit (C1); the universe entry form
// can't save over a different entry (C3).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { ProjectShell } from "./ProjectShell";
import { ToastProvider } from "./Toast";
import { Universe } from "./Universe";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

beforeEach(() => storeData.clear());

const SALTGLASS = "Stories/Saltglass/Saltglass.md";
function shell(files: Record<string, string>) {
  const fs = new MemoryFs(files);
  render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <ProjectShell storyKey="Saltglass" onBack={() => {}} />
      </VaultProvider>
    </ToastProvider>,
  );
  return { fs, user: userEvent.setup() };
}

describe("hand-written content in the views", () => {
  it("edits landmarks as written, keeping a lead sentence and the writer's markers", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS].replace("## Notes\n", "## Landmarks\n\nThe big ones:\n\n* The furnace cracks\n1. First snow\n\n## Notes\n");
    const { fs, user } = shell(files);
    expect(await screen.findByText("The furnace cracks")).toBeInTheDocument();
    expect(screen.getByText("First snow")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit landmarks" }));
    const box = screen.getByLabelText("Landmarks");
    expect(box).toHaveValue("The big ones:\n\n* The furnace cracks\n1. First snow");
    await user.type(box, "\n* The thaw");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("The thaw")).toBeInTheDocument();
    expect(fs.files[SALTGLASS]).toContain("## Landmarks\n\nThe big ones:\n\n* The furnace cracks\n1. First snow\n* The thaw\n");
  });

  it("still turns plain lines into landmarks", async () => {
    const { fs, user } = shell(sampleFiles());
    await user.click(await screen.findByRole("button", { name: "Edit landmarks" }));
    await user.type(screen.getByLabelText("Landmarks"), "The furnace cracks\nFirst snow");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("First snow")).toBeInTheDocument();
    expect(fs.files[SALTGLASS]).toContain("## Landmarks\n\n- The furnace cracks\n- First snow\n");
  });

  it("shows a character's own notes as Markdown", async () => {
    const chars = "---\nskaldleaf: characters\nstory: Saltglass\n---\n\n## Odile\n\n- role: Sailor\n\nA sailor.\n\n- likes tea\n- hates rain\n";
    const { user } = shell({ ...sampleFiles(), "Stories/Saltglass/Characters.md": chars });
    await user.click(await screen.findByRole("button", { name: /^Characters/ }));
    const items = await screen.findAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(expect.arrayContaining(["likes tea", "hates rain"]));
  });
});

const UNI =
  "---\nskaldleaf: universe\ntitle: The Lamplit Coast\nstories:\n  - Saltglass\n  - Lanternfall\n---\n" +
  "## The Lamplighter\n\n- kind: character\n- in Saltglass: Linked\n\nRelights lamps.\n\n" +
  "## The Guild\n\n- kind: faction\n- in Lanternfall: Runs the harbor\n\nOld and patient.\n\n### On the page\n\n- **Colors:** Grey and gold\n";

function universe() {
  const fs = new MemoryFs({ ...sampleFiles(), "Universes/The Lamplit Coast.md": UNI });
  render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <Universe />
      </VaultProvider>
    </ToastProvider>,
  );
  return { fs, user: userEvent.setup() };
}

describe("editing a universe entry", () => {
  it("closes the form when another marker is picked, so it can't save over that entry", async () => {
    const { fs, user } = universe();
    await user.click(await screen.findByRole("button", { name: "The Lamplighter" }));
    await user.click(screen.getByRole("button", { name: "Edit entry" }));
    expect(screen.getByRole("button", { name: "Save entry" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "The Guild" }));
    expect(screen.queryByRole("button", { name: "Save entry" })).not.toBeInTheDocument();
    expect(fs.files["Universes/The Lamplit Coast.md"]).toBe(UNI);
  });

  it("keeps an entry's own kind and rows when it is saved", async () => {
    const { fs, user } = universe();
    await user.click(await screen.findByRole("button", { name: "The Guild" }));
    await user.click(screen.getByRole("button", { name: "Edit entry" }));
    const form = screen.getByRole("button", { name: "Save entry" }).closest("form")!;
    await user.type(within(form).getByLabelText("Canon"), " Very old.");
    await user.click(screen.getByRole("button", { name: "Save entry" }));
    await screen.findByRole("button", { name: "Edit entry" });
    const out = fs.files["Universes/The Lamplit Coast.md"];
    expect(out).toContain("- kind: faction");
    expect(out).toContain("Old and patient. Very old.");
    expect(out).toContain("- **Colors:** Grey and gold");
  });
});
