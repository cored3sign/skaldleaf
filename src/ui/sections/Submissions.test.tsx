import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { today } from "../../domain/dates";
import userEvent from "@testing-library/user-event";
import { MomentumProvider } from "../../state/MomentumContext";
import { VaultProvider } from "../../state/VaultContext";
import { MemoryFs } from "../../storage/fs";
import { sampleConfig, sampleWorld } from "../../test/sampleVault";
import { storeData } from "../../test/tauri";
import { ProjectShell } from "../ProjectShell";
import { ToastProvider } from "../Toast";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../../test/tauri")).MemoryStore }));

beforeEach(() => storeData.clear());

const shift = (days: number) => {
  const [y, m, d] = today().split("-").map(Number);
  const t = new Date(y, m - 1, d + days);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

async function open(files = sampleWorld()) {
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
  await user.click(await screen.findByRole("button", { name: /^Submissions/ }));
  return { fs, user };
}

describe("submissions", () => {
  it("sending is celebrated and logged", async () => {
    const { fs, user } = await open();
    await user.click(await screen.findByRole("button", { name: "Edit Harbor Film Lab" }));
    await user.selectOptions(screen.getByLabelText("Status"), "Submitted");
    await user.click(screen.getByRole("button", { name: "Save submission" }));
    await vi.waitFor(() => expect(fs.files["Logbook.md"]).toContain("· The Lighthouse Ledger · Sent: Harbor Film Lab"));
    expect(await screen.findByText("Sent. Harbor Film Lab has The Lighthouse Ledger now.")).toBeInTheDocument();
  });

  it("turns a close deadline into small steps", async () => {
    const files = sampleWorld();
    const n = "Stories/The Lighthouse Ledger/Notes.md";
    files[n] = files[n].replace("2027-03-01", shift(9));
    await open(files);
    const steps = await screen.findByRole("region", { name: "Next steps for Harbor Film Lab" });
    expect(steps).toHaveTextContent("Harbor Film Lab closes in 9 days. Small steps:");
    expect(within(steps).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Name every main character", "Write a short bio for each main character", "Map the protagonist's arc"]);
  });

  it("never shows a passed deadline", async () => {
    const files = sampleWorld();
    const n = "Stories/The Lighthouse Ledger/Notes.md";
    files[n] = files[n].replace("2027-03-01", "2020-01-01");
    await open(files);
    await screen.findByRole("button", { name: "Edit Harbor Film Lab" });
    expect(screen.queryByRole("region", { name: /^Next steps/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/closed|missed|overdue/i)).not.toBeInTheDocument();
  });
});
