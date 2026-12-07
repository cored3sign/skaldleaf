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

const CHARS = "Stories/Saltglass/Characters.md";
const FILE = `---
skaldleaf: characters
story: Saltglass
---
## Ada Brine
- role: Lead
- mood: wary

A glassblower.

### On the page

- **Who:** Glassblower with burned hands
- **Wants:** The furnace to herself

### Beneath

- **Wound:** Lost her first shop to fire

## Inspector Hale
- role: Rival
- instance_of: Library/Characters#The Auditor
- overrides: Look

### On the page

- **Look:** Grey coat
- **Voice:** Clipped
`;

beforeEach(() => storeData.clear());

const LIBRARY = "---\nskaldleaf: library\nkind: Characters\n---\n## The Auditor\n\n### On the page\n\n- **Look:** Black coat\n- **Voice:** Measured\n\n### Beneath\n\n- **Wants:** A clean report\n";

async function open(files: Record<string, string> = { ...sampleFiles(), [CHARS]: FILE, "Library/Characters.md": LIBRARY }) {
  const fs = new MemoryFs(files);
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
  await user.click(await screen.findByRole("button", { name: /^Characters/ }));
  return { fs, user };
}

describe("characters", () => {
  it("switching layers shows beneath rows and hides page rows from assistive tech", async () => {
    const { user } = await open();
    expect(await screen.findByRole("heading", { level: 2, name: "Ada Brine" })).toBeInTheDocument();
    const page = screen.getByTestId("surface");
    const beneath = screen.getByTestId("strata");
    expect(page).toHaveAttribute("aria-hidden", "false");
    expect(beneath).toHaveAttribute("aria-hidden", "true");
    expect(beneath).toHaveAttribute("inert");
    await user.click(screen.getByRole("button", { name: "Beneath the surface" }));
    expect(screen.getByRole("button", { name: "Beneath the surface" })).toHaveAttribute("aria-pressed", "true");
    expect(page).toHaveAttribute("aria-hidden", "true");
    expect(page).toHaveAttribute("inert");
    expect(beneath).toHaveAttribute("aria-hidden", "false");
    expect(within(beneath).getByText("Lost her first shop to fire")).toBeInTheDocument();
  });

  it("editing a field saves that character's section only", async () => {
    const { fs, user } = await open();
    await user.click(await screen.findByRole("button", { name: "Wants: The furnace to herself" }));
    const box = screen.getByRole("textbox", { name: "Wants" });
    await user.clear(box);
    await user.type(box, "A furnace of her own{Enter}");
    expect(await screen.findByRole("button", { name: "Wants: A furnace of her own" })).toBeInTheDocument();
    const after = fs.files[CHARS];
    expect(after).toContain("- **Wants:** A furnace of her own\n");
    expect(after).toContain("- mood: wary\n");
    expect(after).toContain("A glassblower.\n");
    expect(after.slice(after.indexOf("## Inspector Hale"))).toBe(FILE.slice(FILE.indexOf("## Inspector Hale")));
    expect(fs.writes).toEqual([CHARS]);
  });

  it("adding a character appends a section", async () => {
    const { fs, user } = await open();
    await user.click(await screen.findByRole("button", { name: "Add character" }));
    await user.type(screen.getByLabelText("Name"), "Pell");
    await user.type(screen.getByLabelText("Role"), "Apprentice");
    await user.click(screen.getByRole("button", { name: "Add character" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Pell" })).toBeInTheDocument();
    expect(fs.files[CHARS].startsWith(FILE)).toBe(true);
    expect(fs.files[CHARS]).toContain("\n## Pell\n\n- role: Apprentice\n");
  });

  it("adding a character creates the file on first use", async () => {
    const { fs, user } = await open(sampleFiles());
    expect(await screen.findByText(/No characters yet/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add character" }));
    await user.type(screen.getByLabelText("Name"), "Pell");
    await user.click(screen.getByRole("button", { name: "Add character" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Pell" })).toBeInTheDocument();
    expect(fs.files[CHARS]).toMatch(/^---\nskaldleaf: characters\nstory: Saltglass\n---\n/);
  });

  it("detach requires a reason and records a note", async () => {
    const { fs, user } = await open();
    await user.click(await screen.findByRole("button", { name: /^Inspector Hale/ }));
    expect(await screen.findByText(/Linked to library character/)).toHaveTextContent("The Auditor");
    expect(screen.getByText("Overridden here")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Detach for this story…" }));
    const confirm = screen.getByRole("button", { name: "Detach for this story" });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText("Reason for detaching"), "Here he grew up in the harbor.");
    await user.click(confirm);
    expect(await screen.findByText(/One-off for this story/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Detached. Inspector Hale is now a one-off for this story.");
    expect(fs.files[CHARS]).toContain("- detached: true\n- detach_note: Here he grew up in the harbor.\n");
    expect(fs.files["Stories/Saltglass/Notes.md"]).toMatch(/- \*\*Detached: Inspector Hale\*\* \(\d{4}-\d\d-\d\d\): Here he grew up in the harbor\./);
  });

  it("override buttons change the overrides list", async () => {
    const { fs, user } = await open();
    await user.click(await screen.findByRole("button", { name: /^Inspector Hale/ }));
    await user.click(await screen.findByRole("button", { name: "Override Voice for this story" }));
    await vi.waitFor(() => expect(fs.files[CHARS]).toContain("- overrides: Look, Voice\n"));
    await user.click(await screen.findByRole("button", { name: "Clear override on Look" }));
    await vi.waitFor(() => expect(fs.files[CHARS]).toContain("- overrides: Voice\n"));
  });

  it("a linked character shows library values except its overrides", async () => {
    const { user } = await open();
    await user.click(await screen.findByRole("button", { name: /^Inspector Hale/ }));
    expect(screen.getByRole("button", { name: "Look: Grey coat" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Voice: Measured" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Beneath the surface" }));
    expect(screen.getByRole("button", { name: "Wants: A clean report" })).toBeInTheDocument();
  });

  it("editing a linked value overrides it for this story", async () => {
    const { fs, user } = await open();
    await user.click(await screen.findByRole("button", { name: /^Inspector Hale/ }));
    await user.click(await screen.findByRole("button", { name: "Voice: Measured" }));
    const box = screen.getByRole("textbox", { name: "Voice" });
    await user.clear(box);
    await user.type(box, "Sharp{Enter}");
    await vi.waitFor(() => expect(fs.files[CHARS]).toContain("- overrides: Look, Voice\n"));
    expect(fs.files[CHARS]).toContain("- **Voice:** Sharp\n");
    expect(fs.files["Library/Characters.md"]).toBe(LIBRARY);
  });

  it("a missing original keeps the character's own rows", async () => {
    const { user } = await open({ ...sampleFiles(), [CHARS]: FILE });
    await user.click(await screen.findByRole("button", { name: /^Inspector Hale/ }));
    expect(await screen.findByText(/isn't in the library anymore/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Voice: Clipped" })).toBeInTheDocument();
  });
});
