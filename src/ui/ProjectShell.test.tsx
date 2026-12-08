import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MomentumProvider } from "../state/MomentumContext";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { ProjectShell } from "./ProjectShell";
import { ToastProvider } from "./Toast";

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
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <MomentumProvider>
          <ProjectShell storyKey={storyKey} onBack={onBack} />
        </MomentumProvider>
      </VaultProvider>
    </ToastProvider>,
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

  it("surveying advances the stage and announces it", async () => {
    const { fs, user } = renderShell();
    await user.click(await screen.findByRole("button", { name: "Mark stage 3 surveyed" }));
    expect(await screen.findByRole("button", { name: "Mark stage 4 surveyed" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Stage surveyed: Structure & treatment. Next: First draft.");
    expect(screen.getByText("Stage 4 of 8: First draft")).toBeInTheDocument();
    expect(fs.files[SALTGLASS]).toContain("\nstage: 4\n");
    // The stage change, then the logbook line that records it.
    expect(fs.writes).toEqual([SALTGLASS, "Logbook.md"]);
    expect(fs.files["Logbook.md"]).toContain("· Saltglass · Stage surveyed: Structure & treatment");
  });

  it("hides the survey button at stage 8", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS].replace("stage: 3", "stage: 8");
    renderShell("Saltglass", files);
    expect(await screen.findByText("Stage 8 of 8: Send it out")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /surveyed/ })).not.toBeInTheDocument();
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
      const item = screen.getByRole("button", { name: new RegExp(`^${name}( \\d+)?$`) });
      await user.click(item);
      expect(item).toHaveAttribute("aria-current", "true");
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
    const button = await screen.findByRole("button", { name: "Mark stage 3 surveyed" });
    delete fs.files[SALTGLASS];
    await user.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("Skaldleaf couldn't save the stage.");
    expect(screen.getByRole("button", { name: "Mark stage 3 surveyed" })).toBeEnabled();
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

  it("sub-nav shows item counts", async () => {
    const files = sampleFiles();
    files["Stories/Saltglass/Characters.md"] = "---\nskaldleaf: characters\nstory: Saltglass\n---\n## Ada\n- role: Lead\n\nA glassblower.\n\n## Bram\n\nHer rival.\n";
    files["Stories/Saltglass/Notes.md"] = "---\nskaldleaf: notes\nstory: Saltglass\n---\n## Project notes\n\n- **Scenes** (2026-12-01): Tighten the furnace scene.\n";
    renderShell("Saltglass", files);
    expect(await screen.findByRole("button", { name: "Characters 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Project notes 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scenes 0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Plotlines 0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Versions 0" })).toBeInTheDocument();
  });

  it("notes rail adds a note to the notes file", async () => {
    const { fs, user } = renderShell();
    const rail = await screen.findByRole("complementary", { name: "Project notes" });
    await user.type(within(rail).getByLabelText("New note"), "Winter needs a deadline.");
    await user.click(within(rail).getByRole("button", { name: "Add" }));
    expect(await within(rail).findByText("Winter needs a deadline.")).toBeInTheDocument();
    expect(fs.files["Stories/Saltglass/Notes.md"]).toMatch(/- \*\*Whole project\*\* \(\d{4}-\d\d-\d\d\): Winter needs a deadline\./);
    expect(within(rail).getByLabelText("New note")).toHaveValue("");
  });

  it("the project notes section lists every note with where and when", async () => {
    const files = sampleFiles();
    files["Stories/Saltglass/Notes.md"] = "---\nskaldleaf: notes\nstory: Saltglass\n---\n## Project notes\n\n- **Scenes** (2026-12-01): Tighten the furnace scene.\n- **Whole project** (2026-11-20): Winter is the clock.\n";
    const { user } = renderShell("Saltglass", files);
    await user.click(await screen.findByRole("button", { name: "Project notes 2" }));
    const list = screen.getByRole("list", { name: "All project notes" });
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Scenes2026-12-01Tighten the furnace scene.", "Whole project2026-11-20Winter is the clock."]);
    expect(screen.queryByRole("complementary", { name: "Project notes" })).not.toBeInTheDocument();
    expect(screen.queryByText(/arrives in a later phase/)).not.toBeInTheDocument();
  });

  describe("momentum in the header", () => {
    const withTasks = (tasks: string[]) => {
      const files = sampleFiles();
      files[SALTGLASS] = files[SALTGLASS].replace("created:", `tasks:\n${tasks.map((t) => `  ${t}: done\n`).join("")}created:`);
      return files;
    };

    it("shows the stage and project percentages", async () => {
      renderShell("Saltglass", withTasks(["beats", "setpieces"]));
      const head = await screen.findByRole("region", { name: "Progress" });
      expect(head).toHaveTextContent("Stage 3 · 40%");
      expect(head).toHaveTextContent("Project 4%");
    });

    it("names the next step and takes the writer to it", async () => {
      const { user } = renderShell("Saltglass", withTasks(["beats", "setpieces", "treatment", "outline"]));
      const head = await screen.findByRole("region", { name: "Progress" });
      expect(head).toHaveTextContent("Almost there! 1 task left in Structure & treatment: Stress-test the outline.");
      await user.click(within(head).getByRole("button", { name: "Show me" }));
      expect(await screen.findByRole("heading", { name: "Pipeline checklist" })).toBeInTheDocument();
    });

    it("offers to survey a finished stage", async () => {
      const { user } = renderShell("Saltglass", withTasks(["beats", "setpieces", "treatment", "outline", "stress"]));
      const head = await screen.findByRole("region", { name: "Progress" });
      expect(head).toHaveTextContent("Stage done! Mark it surveyed?");
      await user.click(within(head).getByRole("button", { name: "Mark it surveyed" }));
      expect(await screen.findByText("Stage 4 of 8: First draft")).toBeInTheDocument();
    });

    it("sets and clears a milestone goal", async () => {
      const { fs, user } = renderShell();
      const head = await screen.findByRole("region", { name: "Progress" });
      await user.click(within(head).getByRole("button", { name: "Set a goal" }));
      const form = within(head).getByRole("form", { name: "Milestone goal" });
      expect(within(form).getByRole("option", { name: "4 · First draft" })).toBeInTheDocument();
      expect(within(form).queryByLabelText("By")).not.toBeInTheDocument();
      await user.selectOptions(within(form).getByLabelText("Finish"), "4");
      await user.click(within(form).getByRole("button", { name: "Add a date" }));
      const by = within(form).getByLabelText("By");
      await user.clear(by);
      await user.type(by, "2027-03-01");
      await user.click(within(form).getByRole("button", { name: "Save goal" }));
      await waitFor(() => expect(head).toHaveTextContent("Goal: finish First draft by 1 Mar 2027 · 0%"));
      expect(fs.files[SALTGLASS]).toContain("goal:\n  stage: 4\n  by: 2027-03-01");
      await user.click(within(head).getByRole("button", { name: "Clear goal" }));
      await waitFor(() => expect(fs.files[SALTGLASS]).not.toContain("goal"));
    });

    it("draws a line drawing that fits the story, and lets the writer choose another", async () => {
      const { fs, user } = renderShell();
      await screen.findByRole("region", { name: "Progress" });
      const drawn = () => document.querySelector(".phead [data-emblem]")?.getAttribute("data-emblem");
      expect(drawn()).toBe("vase");
      await user.click(screen.getByRole("button", { name: "Change drawing" }));
      const picker = screen.getByRole("group", { name: "Drawings" });
      expect(within(picker).getByRole("button", { name: "Glass vessel (automatic)" })).toHaveAttribute("aria-pressed", "true");
      await user.click(within(picker).getByRole("button", { name: "Sailing ship" }));
      await waitFor(() => expect(drawn()).toBe("ship"));
      expect(fs.files[SALTGLASS]).toContain("emblem: ship\n");
      expect(screen.queryByRole("group", { name: "Drawings" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Change drawing" }));
      await user.click(within(screen.getByRole("group", { name: "Drawings" })).getByRole("button", { name: "Glass vessel (automatic)" }));
      await waitFor(() => expect(drawn()).toBe("vase"));
      expect(fs.files[SALTGLASS]).not.toContain("emblem");
    });

    it("saves a goal without a date, and Escape closes the form", async () => {
      const { fs, user } = renderShell();
      const head = await screen.findByRole("region", { name: "Progress" });
      await user.click(within(head).getByRole("button", { name: "Set a goal" }));
      let form = within(head).getByRole("form", { name: "Milestone goal" });
      await user.click(within(form).getByRole("button", { name: "Add a date" }));
      await user.click(within(form).getByRole("button", { name: "Remove date" }));
      await user.click(within(form).getByRole("button", { name: "Save goal" }));
      await waitFor(() => expect(head).toHaveTextContent("Goal: finish Structure & treatment · 0%"));
      expect(fs.files[SALTGLASS]).toContain("goal:\n  stage: 3\n");
      expect(fs.files[SALTGLASS]).not.toContain("  by:");
      await user.click(within(head).getByRole("button", { name: "Change" }));
      form = within(head).getByRole("form", { name: "Milestone goal" });
      await user.keyboard("{Escape}");
      expect(within(head).queryByRole("form", { name: "Milestone goal" })).not.toBeInTheDocument();
    });
  });
});
