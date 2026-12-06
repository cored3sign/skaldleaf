import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { App } from "../App";
import { mockCommands, storeData } from "../test/tauri";
import { sampleConfig, sampleFiles } from "../test/sampleVault";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

const files = sampleFiles();

beforeEach(() => {
  storeData.clear();
  vi.mocked(invoke).mockReset();
  vi.mocked(open).mockReset();
});

describe("welcome", () => {
  it("shows the welcome copy and actions", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Start a Skaldleaf vault" })).toBeInTheDocument();
    expect(screen.getByText(/A Skaldleaf vault is a folder of plain Markdown and Fountain files/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open a vault" })).toBeInTheDocument();
  });

  it("opening a plain folder shows the not-a-vault message", async () => {
    mockCommands({
      vault_open: () => {
        throw "NotAVault: the folder is not a Skaldleaf vault";
      },
    });
    vi.mocked(open).mockResolvedValue("/tmp/plain");
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Open a vault" }));
    expect(await screen.findByText("This folder isn't a Skaldleaf vault. Create a new vault, or choose another folder.")).toBeInTheDocument();
    expect(storeData.get("recent")).toBeUndefined();
  });

  it("opens the most recent vault at launch", async () => {
    storeData.set("recent", ["/tmp/Harbor Stories"]);
    mockCommands({
      vault_open: ({ dir }) => ({ path: dir, name: "Harbor Stories" }),
      vault_read: ({ rel }) => files[String(rel)],
      vault_list: () => Object.keys(files).filter((p) => !p.startsWith(".")),
    });
    render(<App />);
    expect(await screen.findByRole("button", { name: "Open Saltglass" })).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByText(sampleConfig().name)).toBeInTheDocument();
  });

  it("shows relink screen when a recent vault is missing", async () => {
    storeData.set("recent", ["/tmp/Gone Vault", "/tmp/Other"]);
    mockCommands({
      vault_open: () => {
        throw "NotFound: the folder or file does not exist";
      },
    });
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText("Skaldleaf can't find the vault at /tmp/Gone Vault. It may have been moved or renamed.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Find it" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove from recent" }));
    expect(await screen.findByRole("heading", { name: "Start a Skaldleaf vault" })).toBeInTheDocument();
    expect(storeData.get("recent")).toEqual(["/tmp/Other"]);
  });

  it("a vault that opens but can't be listed shows an error, not the relink screen", async () => {
    storeData.set("recent", ["/tmp/Harbor Stories"]);
    mockCommands({
      vault_open: ({ dir }) => ({ path: dir, name: "Harbor Stories" }),
      vault_read: ({ rel }) => files[String(rel)],
      vault_list: () => {
        throw "NotFound: the folder or file does not exist";
      },
    });
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("NotFound");
    expect(screen.getByRole("heading", { name: "Your stories" })).toBeInTheDocument();
    expect(screen.queryByText(/can't find the vault/)).not.toBeInTheDocument();
    expect(storeData.get("recent")).toEqual(["/tmp/Harbor Stories"]);
  });
});
