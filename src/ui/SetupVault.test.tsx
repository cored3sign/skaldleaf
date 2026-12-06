import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { invoke } from "@tauri-apps/api/core";
import { App } from "../App";
import { PRESETS } from "../storage/layout";
import { callsTo, mockCommands, storeData } from "../test/tauri";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

const NOT_EMPTY = "That folder isn't empty. Choose an empty folder or a new location so Skaldleaf doesn't mix its files with anything else.";

beforeEach(() => {
  storeData.clear();
  vi.mocked(invoke).mockReset();
  mockCommands({
    vault_create: ({ dir }) => ({ path: dir, name: String(dir).split("/").pop() }),
    vault_write: () => undefined,
    vault_list: () => [],
  });
});

async function openSetup() {
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole("button", { name: "Create a vault" }));
  const name = screen.getByLabelText("Vault name");
  await user.clear(name);
  await user.type(name, "Harbor Stories");
  return user;
}

describe("vault setup", () => {
  it("preview shows the final path", async () => {
    const user = await openSetup();
    await user.type(screen.getByLabelText("Location"), "/tmp/vaults/");
    expect(screen.getByText("/tmp/vaults/Harbor Stories")).toBeInTheDocument();
  });

  it("choosing a folder named like the vault creates it there", async () => {
    const user = await openSetup();
    await user.type(screen.getByLabelText("Location"), "/tmp/vaults/harbor stories/");
    expect(screen.getByText("/tmp/vaults/harbor stories")).toBeInTheDocument();
    expect(screen.getByText(/already named for the vault/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(await screen.findByRole("heading", { name: "Your stories" })).toBeInTheDocument();
    expect(callsTo("vault_create")).toEqual([{ dir: "/tmp/vaults/harbor stories" }]);
  });

  it("create is disabled until the layout is valid", async () => {
    const user = await openSetup();
    const create = screen.getByRole("button", { name: "Create vault" });
    expect(create).toBeDisabled();
    await user.type(screen.getByLabelText("Location"), "/tmp/vaults");
    expect(create).toBeEnabled();
    const characters = screen.getByLabelText("Characters");
    await user.clear(characters);
    await user.type(characters, "../x.md");
    expect(screen.getByText("must stay inside the vault")).toBeInTheDocument();
    expect(create).toBeDisabled();
  });

  it("preview updates with the layout", async () => {
    const user = await openSetup();
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(preview).not.toHaveTextContent("Scripts/");
    await user.click(screen.getByRole("radio", { name: "By type" }));
    expect(preview).toHaveTextContent("Scripts/");
  });

  it("setup shows an error for a non-empty folder", async () => {
    mockCommands({
      vault_create: () => {
        throw "NotEmpty: the folder is not empty";
      },
    });
    const user = await openSetup();
    await user.type(screen.getByLabelText("Location"), "/tmp/vaults");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(await screen.findByText(NOT_EMPTY)).toBeInTheDocument();
    expect(callsTo("vault_create")).toEqual([{ dir: "/tmp/vaults/Harbor Stories" }]);
    expect(callsTo("vault_write")).toEqual([]);
  });

  it("creating writes only the marker and the Obsidian setting", async () => {
    const user = await openSetup();
    await user.type(screen.getByLabelText("Location"), "/tmp/vaults");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(await screen.findByRole("heading", { name: "Your stories" })).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByText("Harbor Stories")).toBeInTheDocument();
    const writes = callsTo("vault_write");
    expect(writes.map((w) => w.rel)).toEqual([".skaldleaf/vault.json", ".obsidian/app.json"]);
    const config = JSON.parse(String(writes[0].contents));
    expect(config).toMatchObject({ skaldleaf: 1, name: "Harbor Stories", layout: PRESETS.byStory });
    expect(JSON.parse(String(writes[1].contents))).toEqual({ showUnsupportedFiles: true });
    expect(storeData.get("recent")).toEqual(["/tmp/vaults/Harbor Stories"]);
  });

  it("creating without the Obsidian setting writes only the marker", async () => {
    const user = await openSetup();
    await user.type(screen.getByLabelText("Location"), "/tmp/vaults");
    await user.click(screen.getByRole("checkbox", { name: "Show Fountain files in Obsidian" }));
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    await screen.findByRole("heading", { name: "Your stories" });
    expect(callsTo("vault_write").map((w) => w.rel)).toEqual([".skaldleaf/vault.json"]);
  });

  it("saves and reuses a template", async () => {
    const user = await openSetup();
    await user.click(screen.getByRole("radio", { name: "By type" }));
    await user.click(screen.getByRole("button", { name: "Save as template…" }));
    await user.type(screen.getByLabelText("Template name"), "Screenplays");
    await user.click(screen.getByRole("button", { name: "Save template" }));
    const saved = await screen.findByRole("radio", { name: "Screenplays" });
    expect(saved).toBeChecked();
    expect(storeData.get("templates")).toEqual({ Screenplays: PRESETS.byType });
    await user.click(screen.getByRole("radio", { name: "By story" }));
    await user.click(saved);
    expect(within(screen.getByRole("region", { name: "Preview" })).getByText(/Scripts\//)).toBeInTheDocument();
  });

  it("refuses a location inside another vault", async () => {
    mockCommands({
      vault_create: () => {
        throw "InsideVault: the location is inside another vault";
      },
    });
    const user = await openSetup();
    await user.type(screen.getByLabelText("Location"), "/tmp/notes");
    await user.click(screen.getByRole("button", { name: "Create vault" }));
    expect(await screen.findByText("That location is inside another vault (it has an .obsidian or .skaldleaf folder). Choose a location outside it so Skaldleaf doesn't mix its files with anything else.")).toBeInTheDocument();
    expect(callsTo("vault_write")).toEqual([]);
  });

  it("location must be a full path", async () => {
    const user = await openSetup();
    const location = screen.getByLabelText("Location");
    await user.type(location, "vaults");
    expect(screen.getByText("Type a full path starting with / or ~, or use Choose…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create vault" })).toBeDisabled();
    await user.clear(location);
    await user.type(location, "~/vaults");
    expect(screen.getByRole("button", { name: "Create vault" })).toBeEnabled();
  });
});
