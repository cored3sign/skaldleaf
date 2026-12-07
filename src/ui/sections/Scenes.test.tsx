import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MomentumProvider } from "../../state/MomentumContext";
import { VaultProvider } from "../../state/VaultContext";
import { MemoryFs } from "../../storage/fs";
import { sampleConfig, sampleFiles } from "../../test/sampleVault";
import { storeData } from "../../test/tauri";
import { ProjectShell } from "../ProjectShell";
import { ToastProvider } from "../Toast";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../../test/tauri")).MemoryStore }));

const SCENES = "Stories/Saltglass/Scenes.md";
const PLOTS = "Stories/Saltglass/Plotlines.md";
const SCENE_FILE = `---
skaldleaf: scenes
story: Saltglass
---
Cards in story order.

## The cracked furnace
- slug: INT. GLASSWORKS - MORNING
- act: 1

### On the page

- **What happens:** The furnace cracks before the first firing.
- **Background detail:** Frost on the windows.
- **Props:** A cold blowpipe

### Beneath

- **Beneath:** She blames herself before anyone else can.

## The bargain
- act: 1

### On the page

- **What happens:** The rivals agree to share.

## First snow
- act: 2

### On the page

- **What happens:** Snow closes the road.
`;
const PLOT_FILE = `---
skaldleaf: plotlines
story: Saltglass
---
## The furnace

Who gets the heat.

- Crack
- Bargain
- Snow
`;

beforeEach(() => storeData.clear());

async function open(section: RegExp, extra: Record<string, string> = {}) {
  const fs = new MemoryFs({ ...sampleFiles(), [SCENES]: SCENE_FILE, [PLOTS]: PLOT_FILE, ...extra });
  render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <MomentumProvider>
          <ProjectShell storyKey="Saltglass" onBack={() => {}} />
        </MomentumProvider>
      </VaultProvider>
    </ToastProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: section }));
  return { fs, user };
}

describe("scenes", () => {
  it("scene cards render in file order with the beneath band", async () => {
    await open(/^Scenes/);
    const cards = await screen.findAllByRole("article");
    expect(cards.map((c) => within(c).getByRole("heading").textContent)).toEqual(["The cracked furnace", "The bargain", "First snow"]);
    expect(cards[0]).toHaveTextContent("1 · INT. GLASSWORKS - MORNING");
    expect(cards[0].querySelector(".beneathrow")).toHaveTextContent("She blames herself before anyone else can.");
    const panel = screen.getByRole("heading", { level: 2, name: "Scenes" }).closest(".panel") as HTMLElement;
    expect(within(panel).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Act 1", "Act 2"]);
  });

  it("moving a scene rewrites the order", async () => {
    const { fs, user } = await open(/^Scenes/);
    await user.click(await screen.findByRole("button", { name: "Move First snow up" }));
    await vi.waitFor(() => expect(fs.files[SCENES].indexOf("## First snow")).toBeLessThan(fs.files[SCENES].indexOf("## The bargain")));
    expect(fs.files[SCENES]).toContain("Cards in story order.\n\n## The cracked furnace");
    expect(fs.files[SCENES]).toContain("- **Props:** A cold blowpipe");
    expect(screen.getByRole("button", { name: "Move The cracked furnace up" })).toBeDisabled();
  });

  it("editing a scene keeps rows it doesn't show", async () => {
    const { fs, user } = await open(/^Scenes/);
    await user.click(await screen.findByRole("button", { name: "Edit The cracked furnace" }));
    const what = screen.getByLabelText("What happens");
    await user.clear(what);
    await user.type(what, "The furnace splits down the middle.");
    await user.click(screen.getByRole("button", { name: "Save scene" }));
    await vi.waitFor(() => expect(fs.files[SCENES]).toContain("- **What happens:** The furnace splits down the middle.\n"));
    expect(fs.files[SCENES]).toContain("- **Props:** A cold blowpipe\n");
    expect(fs.files[SCENES]).toContain("- slug: INT. GLASSWORKS - MORNING\n- act: 1\n");
  });

  it("adds a scene at the end", async () => {
    const { fs, user } = await open(/^Scenes/);
    await user.click(await screen.findByRole("button", { name: "Add scene" }));
    await user.type(screen.getByLabelText("Scene title"), "Thaw");
    await user.type(screen.getByLabelText("Beneath"), "Nobody says sorry.");
    await user.click(screen.getByRole("button", { name: "Save scene" }));
    expect(await screen.findByRole("heading", { name: "Thaw" })).toBeInTheDocument();
    expect(fs.files[SCENES]).toMatch(/## First snow[\s\S]*## Thaw[\s\S]*- \*\*Beneath:\*\* Nobody says sorry\.\n$/);
    await vi.waitFor(() => expect(fs.files["Logbook.md"]).toContain("· Saltglass · New scene card: Thaw"));
  });
});

describe("plotlines", () => {
  it("plotline beats render as stakes and save", async () => {
    const { fs, user } = await open(/^Plotlines/);
    const thread = await screen.findByRole("article", { name: "The furnace" });
    expect(thread.querySelectorAll(".threadroute .stake")).toHaveLength(3);
    expect([...thread.querySelectorAll(".beats li")].map((l) => l.textContent)).toEqual(["Crack", "Bargain", "Snow"]);
    await user.click(within(thread).getByRole("button", { name: "Edit The furnace" }));
    const beats = screen.getByLabelText("Beats, one per line");
    await user.clear(beats);
    await user.type(beats, "Crack{Enter}Bargain{Enter}Thaw");
    await user.click(screen.getByRole("button", { name: "Save thread" }));
    await vi.waitFor(() => expect(fs.files[PLOTS]).toContain("## The furnace\n\nWho gets the heat.\n\n- Crack\n- Bargain\n- Thaw\n"));
    expect((await screen.findByRole("article", { name: "The furnace" })).querySelectorAll(".threadroute .stake")).toHaveLength(3);
  });

  it("adds a thread", async () => {
    const { fs, user } = await open(/^Plotlines/);
    await user.click(await screen.findByRole("button", { name: "Add thread" }));
    await user.type(screen.getByLabelText("Thread name"), "The apprentice");
    await user.type(screen.getByLabelText("Beats, one per line"), "Arrives{Enter}Leaves");
    await user.click(screen.getByRole("button", { name: "Save thread" }));
    expect(await screen.findByRole("article", { name: "The apprentice" })).toBeInTheDocument();
    expect(fs.files[PLOTS]).toContain("## The apprentice\n\n- Arrives\n- Leaves\n");
  });
});
