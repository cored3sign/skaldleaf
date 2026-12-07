import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { today } from "../domain/dates";
import { MomentumProvider } from "../state/MomentumContext";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles, sampleWorld } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { Gallery } from "./Gallery";
import { ToastProvider } from "./Toast";
import { Tweaks } from "./Tweaks";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

beforeEach(() => storeData.clear());

const SALT = "Stories/Saltglass/Saltglass.md";
const shift = (days: number) => {
  const [y, m, d] = today().split("-").map(Number);
  const t = new Date(y, m - 1, d + days);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

function mount(files: Record<string, string>, withTweaks = false) {
  const fs = new MemoryFs(files);
  const view = render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <MomentumProvider>
          <Gallery onOpen={vi.fn()} />
          {withTweaks && <Tweaks />}
        </MomentumProvider>
      </VaultProvider>
    </ToastProvider>,
  );
  return { fs, view, user: userEvent.setup() };
}

const ready = () => screen.findByRole("region", { name: "Within reach" });

describe("progress on the cards", () => {
  it("shows the stage and the project as percentages", async () => {
    mount(sampleWorld());
    await ready();
    const card = screen.getByRole("button", { name: "Open The Lighthouse Ledger" });
    expect(card).toHaveTextContent("Stage 2 · 0%");
    expect(card).toHaveTextContent("Project 4%");
  });

  it("keeps an imported idea's label and says what looks done", async () => {
    const files = sampleFiles();
    files[SALT] = files[SALT].replace("created:", "imported_from: notes.md\ngenre: Drama\ntone: Wintry\ncreated:").replace("logline: Two rival", "logline: In a fading harbor town two rival");
    mount(files);
    await ready();
    const card = screen.getByRole("button", { name: "Open Saltglass" });
    await waitFor(() => expect(card).toHaveTextContent("Imported idea · 2 tasks look done"));
  });

  it("badges a rating and filters to the ideas worth pushing", async () => {
    const files = sampleFiles();
    files[SALT] = files[SALT].replace("created:", "promise: push\npromise_by: Claude\npromise_on: 2026-12-06\ncreated:");
    const { user } = mount(files);
    await ready();
    const badge = within(screen.getByRole("button", { name: "Open Saltglass" })).getByText("Worth pushing");
    expect(badge).toHaveAttribute("title", "Claude's rating (feedback, not a forecast)");
    await user.click(screen.getByRole("button", { name: "Worth pushing 1" }));
    expect(screen.getAllByRole("button", { name: /^Open / }).map((b) => b.getAttribute("aria-label"))).toEqual(["Open Saltglass"]);
  });

  it("shows the nudge on a card that's almost there", async () => {
    const files = sampleFiles();
    files[SALT] = files[SALT].replace("created:", "tasks:\n  beats: done\n  setpieces: done\n  treatment: done\n  outline: done\ncreated:");
    mount(files);
    await ready();
    expect(screen.getByRole("button", { name: "Open Saltglass" })).toHaveTextContent("Almost there! 1 task left in Structure & treatment: Stress-test the outline.");
  });
});

describe("within reach", () => {
  it("lists a close deadline first, then the nearest stage", async () => {
    const files = sampleWorld();
    files["Stories/Saltglass/Notes.md"] = `---\nskaldleaf: notes\nstory: Saltglass\n---\n## Submissions\n\n| Where | Type | Status | Sent | Deadline | Response | Follow-up |\n| --- | --- | --- | --- | --- | --- | --- |\n| Harbor Lights Fellowship | Fellowship | Planning |  | ${shift(9)} |  |  |\n`;
    mount(files);
    const shelf = await ready();
    await waitFor(() => expect(within(shelf).getAllByRole("button").map((b) => b.textContent)).toEqual([
      expect.stringContaining("Saltglass: Harbor Lights Fellowship closes in 9 days"),
      expect.stringContaining("Lanternfall: 3 tasks from finishing Concept"),
      expect.stringContaining("The Lighthouse Ledger: 4 tasks from finishing Characters & theme"),
    ]));
  });

  it("welcomes instead of an empty shelf", async () => {
    const files = sampleFiles();
    for (const k of Object.keys(files)) files[k] = files[k].replace(/^logline: .*$/m, "logline: A short one.");
    mount(files);
    const shelf = await ready();
    await waitFor(() => expect(shelf).toHaveTextContent("Nothing's close to a milestone yet. Tick a task in any story and it will show up here."));
  });
});

describe("this week on the map", () => {
  const log = (lines: string[]) => `---\nskaldleaf: logbook\n---\n\n## Week of x\n\n${lines.join("\n")}\n`;

  it("adds up this week's steps", async () => {
    const t = today();
    mount({ ...sampleFiles(), "Logbook.md": log([`- ${t} · Saltglass · 120 new words`, `- ${t} · Saltglass · Task done: Write the logline`, `- ${t} · Saltglass · Sent: Harbor Lights`, "- 2020-01-06 · Saltglass · Task done: Lock a working title"]) });
    const panel = await screen.findByRole("region", { name: "This week on the map" });
    await waitFor(() => expect(panel).toHaveTextContent("3 steps this week"));
    expect(panel).toHaveTextContent("120 words");
    expect(panel).toHaveTextContent("1 task");
    expect(panel).toHaveTextContent("1 sent out");
    expect(panel).toHaveTextContent("4 steps since you started");
  });

  it("invites on an empty week", async () => {
    mount({ ...sampleFiles(), "Logbook.md": log(["- 2020-01-06 · Saltglass · Task done: Lock a working title"]) });
    const panel = await screen.findByRole("region", { name: "This week on the map" });
    await waitFor(() => expect(panel).toHaveTextContent("A new week. 1 step so far, all of them yours."));
  });

  it("shows the habit set in Tweaks, without streaks", async () => {
    const { user } = mount(sampleFiles(), true);
    await ready();
    await user.click(screen.getByRole("button", { name: "Tweaks" }));
    await user.clear(screen.getByLabelText("Weekly habit"));
    await user.type(screen.getByLabelText("Weekly habit"), "3");
    await user.selectOptions(screen.getByLabelText("Habit unit"), "pages");
    await user.click(screen.getByRole("button", { name: "Save habit" }));
    const panel = screen.getByRole("region", { name: "This week on the map" });
    await waitFor(() => expect(panel).toHaveTextContent("This week: 0 of 3 pages"));
    expect(storeData.get("habits")).toEqual({ "Harbor Stories": { n: 3, unit: "pages" } });
  });
});

describe("welcome back", () => {
  it("lists what changed since the last visit, and goes away", async () => {
    const files = sampleWorld();
    const first = mount(files);
    await ready();
    await waitFor(() => expect(storeData.get("snapshots")).toBeTruthy());
    first.view.unmount();
    files["Stories/Saltglass/Scenes.md"] = "---\nskaldleaf: scenes\nstory: Saltglass\n---\n## Thaw\n\n## Frost\n";
    const { user } = mount(files);
    const panel = await screen.findByRole("region", { name: "Since you were last here" });
    expect(panel).toHaveTextContent("Saltglass: 2 new scene cards");
    await user.click(within(panel).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("region", { name: "Since you were last here" })).not.toBeInTheDocument();
  });
});
