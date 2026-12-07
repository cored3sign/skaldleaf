import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

const DRAFT = "Stories/Saltglass/Saltglass.fountain";
const VDIR = ".skaldleaf/versions/Saltglass";
const SCRIPT = "INT. GLASSWORKS - MORNING\n\nThe furnace ticks.\n\nEXT. HARBOR - NIGHT\n\nSnow on the boats.\n";
const SCENES = `---
skaldleaf: scenes
story: Saltglass
---
## The cracked furnace

### On the page

- **What happens:** The furnace cracks.

## Snow on the harbor
- slug: EXT. HARBOR - NIGHT

### On the page

- **What happens:** Snow closes the road.
`;

beforeEach(() => storeData.clear());
afterEach(() => vi.useRealTimers());

async function open(section: RegExp, extra: Record<string, string> = {}) {
  const fs = new MemoryFs({ ...sampleFiles(), [DRAFT]: SCRIPT, "Stories/Saltglass/Scenes.md": SCENES, ...extra });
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

describe("draft", () => {
  it("typing autosaves the draft file", async () => {
    const { fs, user } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    expect(box).toHaveValue(SCRIPT);
    await user.click(box);
    await user.type(box, "{Control>}{End}{/Control}BRAM\nCold again.");
    expect(fs.writes).not.toContain(DRAFT);
    await vi.waitFor(() => expect(fs.files[DRAFT]).toBe(`${SCRIPT}BRAM\nCold again.`), { timeout: 2000 });
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("leaving the editor saves at once", async () => {
    const { fs, user } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    await user.click(box);
    fireEvent.change(box, { target: { value: `${SCRIPT}More.` } });
    await user.tab();
    await vi.waitFor(() => expect(fs.files[DRAFT]).toBe(`${SCRIPT}More.`), { timeout: 300 });
  });

  it("cursor in scene 2 shows scene card 2", async () => {
    await open(/^Draft/);
    const box = (await screen.findByLabelText("Screenplay in Fountain format")) as HTMLTextAreaElement;
    const card = screen.getByRole("article", { name: /Scene card/ });
    expect(card).toHaveTextContent("The cracked furnace");
    act(() => {
      box.setSelectionRange(SCRIPT.indexOf("Snow"), SCRIPT.indexOf("Snow"));
      fireEvent.select(box);
    });
    expect(screen.getByRole("article", { name: /Scene card/ })).toHaveTextContent("Snow closes the road.");
    expect(document.querySelector(".sheet .scene.on")).toHaveTextContent("EXT. HARBOR - NIGHT");
  });

  it("shows the act one budget for the form", async () => {
    await open(/^Draft/);
    expect(await screen.findByText(/of 12 pp/)).toBeInTheDocument();
  });

  it("saving a version stamps v1", async () => {
    const { fs, user } = await open(/^Draft/);
    await user.click(await screen.findByRole("button", { name: "Save a version" }));
    await user.type(screen.getByLabelText("What changed and why"), "First full pass.");
    await user.click(screen.getByRole("button", { name: "Save version" }));
    const chip = await screen.findByText("v1");
    expect(chip).toHaveClass("vchip");
    expect(fs.files[`${VDIR}/v1.fountain`]).toBe(SCRIPT);
    expect(JSON.parse(fs.files[`${VDIR}/versions.json`])).toEqual([{ n: 1, date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), note: "First full pass." }]);
    expect(screen.getByRole("status")).toHaveTextContent("Saved v1.");
  });

  it("book stories get manuscript guidance instead of the editor", async () => {
    const files = sampleFiles();
    files["Stories/Saltglass/Saltglass.md"] = files["Stories/Saltglass/Saltglass.md"].replace("format: film", "format: book").replace("form: TV pilot", "form: Novel");
    const fs = new MemoryFs(files);
    render(
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <MomentumProvider>
          <ProjectShell storyKey="Saltglass" onBack={() => {}} />
        </MomentumProvider>
      </VaultProvider>,
    );
    await userEvent.setup().click(await screen.findByRole("button", { name: /^Draft/ }));
    expect(screen.queryByLabelText("Screenplay in Fountain format")).not.toBeInTheDocument();
    expect(screen.getByText("Use standard manuscript format")).toBeInTheDocument();
  });
});

describe("versions", () => {
  const withVersion = {
    [`${VDIR}/v1.fountain`]: "INT. OLD - DAY\n\nOld words.\n",
    [`${VDIR}/versions.json`]: JSON.stringify([{ n: 1, date: "2026-12-01", note: "First pass." }]),
  };

  it("lists versions and shows one read-only", async () => {
    const { user } = await open(/^Versions/, withVersion);
    const item = await screen.findByRole("listitem", { name: /v1/ });
    expect(item).toHaveTextContent("2026-12-01");
    expect(item).toHaveTextContent("First pass.");
    await user.click(within(item).getByRole("button", { name: "View v1" }));
    expect(await screen.findByText("Old words.")).toBeInTheDocument();
  });

  it("restore saves current text as a new version first", async () => {
    const { fs, user } = await open(/^Versions/, withVersion);
    await user.click(await screen.findByRole("button", { name: "Restore v1" }));
    await user.click(screen.getByRole("button", { name: "Restore" }));
    await vi.waitFor(() => expect(fs.files[DRAFT]).toBe("INT. OLD - DAY\n\nOld words.\n"));
    expect(fs.files[`${VDIR}/v2.fountain`]).toBe(SCRIPT);
    expect(JSON.parse(fs.files[`${VDIR}/versions.json`])[1]).toMatchObject({ n: 2, note: "Before restoring v1" });
    expect(fs.writes.indexOf(`${VDIR}/v2.fountain`)).toBeLessThan(fs.writes.indexOf(DRAFT));
    expect(screen.getByRole("status")).toHaveTextContent("Restored v1. Your previous draft is saved as v2.");
  });
});

describe("draft changed in another app", () => {
  const OTHER = "INT. GLASSWORKS - MORNING\n\nRewritten in another app.\n";

  it("doesn't save over it; keeping your version saves theirs as a version first", async () => {
    const { fs, user } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    fs.files[DRAFT] = OTHER;
    await user.click(box);
    fireEvent.change(box, { target: { value: `${SCRIPT}Mine.` } });
    await user.tab();
    expect(await screen.findByText(/changed in another app/)).toBeInTheDocument();
    expect(fs.files[DRAFT]).toBe(OTHER);
    await user.click(screen.getByRole("button", { name: "Keep my version" }));
    await vi.waitFor(() => expect(fs.files[DRAFT]).toBe(`${SCRIPT}Mine.`));
    expect(Object.entries(fs.files).some(([p, t]) => p.startsWith(VDIR) && p.endsWith(".fountain") && t === OTHER)).toBe(true);
  });

  it("using their version keeps yours as a version", async () => {
    const { fs, user } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    fs.files[DRAFT] = OTHER;
    await user.click(box);
    fireEvent.change(box, { target: { value: `${SCRIPT}Mine.` } });
    await user.tab();
    await user.click(await screen.findByRole("button", { name: "Use the other app's version" }));
    await vi.waitFor(() => expect(box).toHaveValue(OTHER));
    expect(fs.files[DRAFT]).toBe(OTHER);
    expect(Object.entries(fs.files).some(([p, t]) => p.startsWith(VDIR) && p.endsWith(".fountain") && t === `${SCRIPT}Mine.`)).toBe(true);
  });

  it("an untouched draft picks up the other app's change when the window regains focus", async () => {
    const { fs } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    fs.files[DRAFT] = OTHER;
    fireEvent.focus(window);
    await vi.waitFor(() => expect(box).toHaveValue(OTHER));
  });

  it("a session of 50 words or more is logged when the writer leaves the Draft", async () => {
    const { fs, user } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    const sixty = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");
    fireEvent.change(box, { target: { value: `${SCRIPT}${sixty}\n` } });
    await user.click(screen.getByRole("button", { name: /^Overview/ }));
    await vi.waitFor(() => expect(fs.files["Logbook.md"]).toContain("· Saltglass · 60 new words"));
  });

  it("a short session isn't logged", async () => {
    const { fs, user } = await open(/^Draft/);
    const box = await screen.findByLabelText("Screenplay in Fountain format");
    fireEvent.change(box, { target: { value: `${SCRIPT}Just a few words.\n` } });
    await user.click(screen.getByRole("button", { name: /^Overview/ }));
    await vi.waitFor(() => expect(fs.files[DRAFT]).toContain("Just a few words."));
    expect(fs.files["Logbook.md"]).toBeUndefined();
  });
});
