import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { open } from "@tauri-apps/plugin-dialog";
import { VaultProvider } from "../state/VaultContext";
import { MemoryFs, type ImportReader } from "../storage/fs";
import { sampleConfig, sampleFiles } from "../test/sampleVault";
import { storeData } from "../test/tauri";
import { Gallery } from "./Gallery";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

const PICKED: Record<string, string> = {
  "/tmp/drafts/Tin Crown.md": "---\ntags: [novel]\n---\nA carnival queen loses her crown.\n",
  "/tmp/drafts/Night Ferry.fountain": "INT. FERRY CABIN - NIGHT\n",
  "/tmp/drafts/Huge.md": "",
};
const reader: ImportReader = {
  async read(path) {
    if (path.endsWith("Huge.md")) throw "TooLarge: files over 2 MB can't be imported";
    return { name: path.split("/").pop()!, contents: PICKED[path] };
  },
};

beforeEach(() => {
  storeData.clear();
  vi.mocked(open).mockReset();
});

describe("import dialog", () => {
  it("dialog imports picked files", async () => {
    vi.mocked(open).mockResolvedValue(Object.keys(PICKED));
    const fs = new MemoryFs(sampleFiles());
    const user = userEvent.setup();
    render(
      <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
        <Gallery onOpen={() => undefined} reader={reader} />
      </VaultProvider>,
    );
    await screen.findByRole("button", { name: "Open Saltglass" });
    await user.click(screen.getByRole("button", { name: "Import files" }));
    const dialog = screen.getByRole("dialog", { name: "Import files" });
    expect(within(dialog).getByText("Originals are only read. Each file becomes a new story in this vault.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Choose files…" }));
    expect(vi.mocked(open)).toHaveBeenCalledWith(expect.objectContaining({ multiple: true, filters: [expect.objectContaining({ extensions: ["md", "markdown", "fountain", "txt"] })] }));

    expect(await within(dialog).findByLabelText("Title for Tin Crown.md")).toHaveValue("Tin Crown");
    expect(within(dialog).getByLabelText("Format for Tin Crown.md")).toHaveValue("book");
    expect(within(dialog).getByLabelText("Format for Night Ferry.fountain")).toHaveValue("film");
    expect(within(dialog).getByText("Huge.md: files over 2 MB can't be imported")).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText("Form for Tin Crown.md"), "Novella");
    await user.click(within(dialog).getByRole("button", { name: "Import 2 files" }));
    expect(await screen.findByRole("button", { name: "Open Tin Crown" })).toHaveTextContent("Novella");
    expect(screen.getByRole("button", { name: "Open Night Ferry" })).toHaveTextContent("Imported");
    expect(screen.getByRole("button", { name: "All 5" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
