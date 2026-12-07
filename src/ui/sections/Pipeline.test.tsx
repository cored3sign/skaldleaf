import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MomentumProvider } from "../../state/MomentumContext";
import { VaultProvider } from "../../state/VaultContext";
import { MemoryFs } from "../../storage/fs";
import { today } from "../../storage/project";
import { sampleConfig, sampleFiles, sampleWorld } from "../../test/sampleVault";
import { storeData } from "../../test/tauri";
import { Guide } from "../Guide";
import { ProjectShell } from "../ProjectShell";
import { ToastProvider } from "../Toast";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../../test/tauri")).MemoryStore }));

const LEDGER = "Stories/The Lighthouse Ledger/The Lighthouse Ledger.md";
const NOTES = "Stories/The Lighthouse Ledger/Notes.md";
beforeEach(() => storeData.clear());

const shift = (days: number) => {
  const [y, m, d] = today().split("-").map(Number);
  const t = new Date(y, m - 1, d + days);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

async function open(section: RegExp, files = sampleFiles()) {
  const fs = new MemoryFs(files);
  render(
    <ToastProvider>
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <MomentumProvider>
          <ProjectShell storyKey="The Lighthouse Ledger" onBack={() => {}} />
        </MomentumProvider>
      </VaultProvider>
    </ToastProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: section }));
  return { fs, user };
}

describe("pipeline checklist", () => {
  it("setting a task status writes frontmatter", async () => {
    const { fs, user } = await open(/^Pipeline checklist/);
    const status = await screen.findByRole("group", { name: "Status of Write the logline" });
    await user.click(within(status).getByRole("button", { name: "Done" }));
    await vi.waitFor(() => expect(fs.files[LEDGER]).toMatch(/\ntasks: ?\n\s+logline: done\n/));
    expect(within(screen.getByRole("group", { name: "Status of Write the logline" })).getByRole("button", { name: "Done" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/^Next up/).closest(".nextup")).toHaveTextContent("Lock a working title");
    await user.click(within(screen.getByRole("group", { name: "Status of Write the logline" })).getByRole("button", { name: "Not started" }));
    await vi.waitFor(() => expect(fs.files[LEDGER]).not.toContain("logline: done"));
  });

  it("finishing the current stage's last task offers to survey it", async () => {
    const files = sampleFiles();
    files[LEDGER] = files[LEDGER].replace("stage: 2", "stage: 1");
    const { fs, user } = await open(/^Pipeline checklist/, files);
    await screen.findAllByRole("group", { name: /^Status of/ });
    const stage = document.querySelector("details.stagebox") as HTMLElement;
    const groups = within(stage).getAllByRole("group", { name: /^Status of/ });
    for (const g of groups) await user.click(within(g).getByRole("button", { name: "Done" }));
    await user.click(await within(stage).findByRole("button", { name: "Mark stage 1 surveyed" }));
    await vi.waitFor(() => expect(fs.files[LEDGER]).toContain("\nstage: 2\n"));
  });
});

describe("submissions", () => {
  it("submissions sort by deadline and flag due-soon", async () => {
    const table = ["| Where | Type | Status | Sent | Deadline | Response | Follow-up |", "| --- | --- | --- | --- | --- | --- | --- |",
      `| Far Fest | Contest | Planning |  | ${shift(40)} |  |  |`,
      "| Someday Lab | Lab | Planning |  |  |  |  |",
      `| Soon Fellowship | Fellowship | Planning |  | ${shift(5)} |  |  |`,
      `| Old Contest | Contest | Submitted | 2026-01-01 | ${shift(-3)} |  |  |`].join("\n");
    const files = { ...sampleFiles(), [NOTES]: `---\nskaldleaf: notes\nstory: The Lighthouse Ledger\n---\n## Project notes\n\n## Submissions\n\n${table}\n` };
    await open(/^Submissions/, files);
    const rows = (await screen.findAllByRole("row")).slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent)).toEqual(["Old Contest", "Soon Fellowship", "Far Fest", "Someday Lab"]);
    expect(rows[1]).toHaveClass("soon");
    expect(rows[1]).toHaveTextContent("5 days left");
    expect(rows[2]).not.toHaveClass("soon");
    expect(rows[2]).toHaveTextContent("40 days left");
    // A passed deadline shows its date only: never "closed", "missed" or an overdue count.
    expect(rows[0]).toHaveTextContent(shift(-3));
    expect(rows[0]).not.toHaveTextContent(/closed|missed|overdue|ago/i);
  });

  it("adds a submission row", async () => {
    const { fs, user } = await open(/^Submissions/);
    await user.click(await screen.findByRole("button", { name: "Add a submission" }));
    await user.type(screen.getByLabelText("Where"), "Harbor Lab");
    await user.selectOptions(screen.getByLabelText("Status"), "Submitted");
    await user.type(screen.getByLabelText("Deadline"), shift(10));
    await user.click(screen.getByRole("button", { name: "Save submission" }));
    expect(await screen.findByRole("cell", { name: "Harbor Lab" })).toBeInTheDocument();
    expect(fs.files[NOTES]).toMatch(/\| Harbor Lab \|  \| Submitted \|  \| \d{4}-\d\d-\d\d \|  \|  \|/);
  });
});

describe("guide", () => {
  it("guide switches format", async () => {
    const user = userEvent.setup();
    render(<Guide />);
    expect(screen.getByRole("heading", { name: "How a script reaches the screen" })).toBeInTheDocument();
    expect(screen.getByText(/Check each program's own site/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Books" }));
    expect(screen.getByRole("button", { name: "Books" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "How a book reaches readers" })).toBeInTheDocument();
    expect(screen.getByText("Query letter")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "How a script reaches the screen" })).not.toBeInTheDocument();
  });

  it("ticking the last task of the stage logs two wins", async () => {
    const files = sampleFiles();
    files[LEDGER] = files[LEDGER].replace("created:", "tasks:\n  names: done\n  bios: done\n  arc: done\n  theme: done\ncreated:");
    const { fs, user } = await open(/^Pipeline checklist/, files);
    const status = await screen.findByRole("group", { name: "Status of Define the world and its locations" });
    await user.click(within(status).getByRole("button", { name: "Done" }));
    await vi.waitFor(() => expect(fs.files["Logbook.md"]).toContain("· The Lighthouse Ledger · Stage done: Characters & theme"));
    expect(fs.files["Logbook.md"]).toContain("· The Lighthouse Ledger · Task done: Define the world and its locations");
    expect(await screen.findByText("Characters & theme is done. Next: mark it surveyed.")).toBeInTheDocument();
  });

  it("asks the writer to confirm a task that looks done", async () => {
    const { fs, user } = await open(/^Pipeline checklist/, sampleWorld());
    const task = (await screen.findByRole("heading", { name: "Define genre, tone, and audience" })).closest(".task") as HTMLElement;
    await within(task).findByText("Looks done: confirm?");
    expect(fs.files[LEDGER]).not.toContain("genre: done");
    await user.click(within(task).getByRole("button", { name: "Confirm" }));
    await vi.waitFor(() => expect(fs.files[LEDGER]).toMatch(/\n  genre: done\n/));
    await vi.waitFor(() => expect(fs.files["Logbook.md"]).toContain("Task done: Define genre, tone, and audience"));
  });
});
