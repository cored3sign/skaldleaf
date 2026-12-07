import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { VaultProvider } from "./VaultContext";
import { MomentumProvider, useMomentum } from "./MomentumContext";
import { ToastProvider } from "../ui/Toast";
import { MemoryFs } from "../storage/fs";
import { sampleConfig, sampleWorld } from "../test/sampleVault";
import { storeData } from "../test/tauri";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

beforeEach(() => storeData.clear());

const DRAFT = "Stories/The Lighthouse Ledger/The Lighthouse Ledger.fountain";
let api: ReturnType<typeof useMomentum>;

function Probe() {
  api = useMomentum();
  return (
    <div>
      <p>{api.ready ? "ready" : "loading"}</p>
      <p data-testid="welcome">{api.welcome === null ? "first visit" : api.welcome.map((e) => `${e.story}: ${e.text}`).join(" | ")}</p>
    </div>
  );
}

function mount(fs: MemoryFs) {
  return render(
    <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
      <ToastProvider>
        <MomentumProvider>
          <p>Gallery</p>
          <Probe />
        </MomentumProvider>
      </ToastProvider>
    </VaultProvider>,
  );
}

const pages = (n: number) => Array.from({ length: n }, (_, i) => `INT. HARBOR OFFICE - NIGHT ${i}\n\n${"Wren checks the ledger again and again, line by line, as the lamp gutters. ".repeat(12)}\n`).join("\n");

describe("momentum", () => {
  it("takes a baseline on first open and credits nothing", async () => {
    const files = sampleWorld();
    const fs = new MemoryFs(files);
    mount(fs);
    await screen.findByText("ready");
    expect(screen.getByTestId("welcome")).toHaveTextContent("first visit");
    expect(fs.writes).not.toContain("Logbook.md");
    expect(fs.files["Logbook.md"]).toBe(files["Logbook.md"]);
    expect(api.log).toHaveLength(7);
    expect(storeData.get("snapshots")).toHaveProperty("Harbor Stories");
  });

  it("credits pages written in another app on the next open", async () => {
    const files = sampleWorld();
    const first = mount(new MemoryFs(files));
    await screen.findByText("ready");
    first.unmount();
    files[DRAFT] = `${files[DRAFT]}\n${pages(8)}`;
    const fs = new MemoryFs(files);
    mount(fs);
    await waitFor(() => expect(screen.getByTestId("welcome")).toHaveTextContent(/The Lighthouse Ledger: \d+ new draft words, \d+ new draft pages \(written outside Skaldleaf\)/));
    expect(fs.files["Logbook.md"]).toMatch(/· The Lighthouse Ledger · \d+ new draft words, \d+ new draft pages \(written outside Skaldleaf\)/);
  });

  it("says welcome back with nothing new", async () => {
    const files = sampleWorld();
    const first = mount(new MemoryFs(files));
    await screen.findByText("ready");
    first.unmount();
    mount(new MemoryFs(files));
    await screen.findByText("ready");
    expect(screen.getByTestId("welcome")).toHaveTextContent("");
    expect(api.welcome).toEqual([]);
  });

  it("shows its children before the facts are loaded", async () => {
    const fs = new MemoryFs(sampleWorld());
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const read = fs.read.bind(fs);
    fs.read = async (p: string) => {
      if (p.endsWith("Notes.md")) await gate;
      return read(p);
    };
    mount(fs);
    expect(screen.getByText("Gallery")).toBeInTheDocument();
    await waitFor(() => expect(api.facts).toEqual({}));
    expect(screen.getByText("loading")).toBeInTheDocument();
    release();
    await screen.findByText("ready");
    expect(Object.keys(api.facts).sort()).toEqual(["Lanternfall", "Saltglass", "The Lighthouse Ledger"]);
  });

  it("records a win in the logbook and says so", async () => {
    const fs = new MemoryFs(sampleWorld());
    mount(fs);
    await screen.findByText("ready");
    await act(() => api.record([{ size: "small", story: "Saltglass", key: "Saltglass", text: "Task done: Write the logline", toast: "Logline done." }]));
    expect(fs.files["Logbook.md"]).toMatch(/- \d{4}-\d\d-\d\d · Saltglass · Task done: Write the logline/);
    expect(api.log[0]).toMatchObject({ story: "Saltglass", text: "Task done: Write the logline" });
    expect(screen.getByRole("status")).toHaveTextContent("Logline done.");
    expect(api.lastWin?.win.text).toBe("Task done: Write the logline");
  });

  it("still credits outside work when the window regains focus during the first load", async () => {
    const files = sampleWorld();
    const first = mount(new MemoryFs(files));
    await screen.findByText("ready");
    first.unmount();
    files["Stories/Saltglass/Scenes.md"] = "---\nskaldleaf: scenes\nstory: Saltglass\n---\n## Thaw\n\n## Frost\n";
    const fs = new MemoryFs(files);
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const read = fs.read.bind(fs);
    let held = true;
    fs.read = async (p: string) => {
      if (held && p.endsWith("Notes.md")) await gate;
      return read(p);
    };
    mount(fs);
    await waitFor(() => expect(screen.getByText("loading")).toBeInTheDocument());
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await new Promise((r) => setTimeout(r, 20));
    });
    held = false;
    release();
    await waitFor(() => expect(screen.getByTestId("welcome")).toHaveTextContent("Saltglass: 2 new scene cards (written outside Skaldleaf)"));
    expect(fs.files["Logbook.md"]).toContain("· Saltglass · 2 new scene cards (written outside Skaldleaf)");
  });

  it("keeps every line when two wins are recorded at once", async () => {
    const fs = new MemoryFs(sampleWorld());
    mount(fs);
    await screen.findByText("ready");
    await act(() => Promise.all([api.record([{ size: "small", story: "Saltglass", text: "New character: Ines" }]), api.record([{ size: "small", story: "Lanternfall", text: "New scene card: The bell" }])]).then(() => {}));
    expect(fs.files["Logbook.md"]).toContain("· Saltglass · New character: Ines");
    expect(fs.files["Logbook.md"]).toContain("· Lanternfall · New scene card: The bell");
  });
});
