import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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
});
