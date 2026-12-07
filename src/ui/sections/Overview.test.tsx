import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VaultProvider } from "../../state/VaultContext";
import { MemoryFs } from "../../storage/fs";
import { sampleConfig, sampleFiles } from "../../test/sampleVault";
import { callsTo, mockCommands, storeData } from "../../test/tauri";
import { ProjectShell } from "../ProjectShell";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../../test/tauri")).MemoryStore }));

const SALTGLASS = "Stories/Saltglass/Saltglass.md";
beforeEach(() => storeData.clear());

function renderShell(files = sampleFiles()) {
  const fs = new MemoryFs(files);
  render(
    <VaultProvider initialFs={fs} initialConfig={sampleConfig()}>
      <ProjectShell storyKey="Saltglass" onBack={() => {}} />
    </VaultProvider>,
  );
  return { fs, user: userEvent.setup() };
}

describe("overview and bible", () => {
  it("editing the synopsis saves only that section", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS].replace("## Notes\n", "## Notes\n\nKeep the cold.\n");
    const { fs, user } = renderShell(files);
    await user.click(await screen.findByRole("button", { name: "Edit synopsis" }));
    await user.type(screen.getByLabelText("Synopsis"), "Two rivals share a furnace.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Two rivals share a furnace.")).toBeInTheDocument();
    expect(fs.writes).toEqual([SALTGLASS]);
    expect(fs.files[SALTGLASS]).toContain("## Synopsis\n\nTwo rivals share a furnace.\n\n## Notes\n\nKeep the cold.\n");
    expect(fs.files[SALTGLASS]).toContain("stage: 3\n");
  });

  it("shows landmarks, the sub line and the imported note", async () => {
    const files = sampleFiles();
    files[SALTGLASS] = files[SALTGLASS]
      .replace("created:", "genre: Drama\ntone: Wry\ncomps: Local Hero\nimported_from: notes/salt.md\ncreated:")
      .replace("## Notes\n", "## Landmarks\n\n- The furnace cracks\n- First snow\n\n## Notes\n\n## Imported\n\nOld idea text.\n");
    renderShell(files);
    expect(await screen.findByText("The furnace cracks")).toBeInTheDocument();
    expect(screen.getByText("First snow")).toBeInTheDocument();
    expect(screen.getByText("TV pilot · Film & TV · Drama · Wry · Comparable: Local Hero")).toBeInTheDocument();
    expect(screen.getByText("Old idea text.")).toBeInTheDocument();
  });

  it("bible adds a Theme section on first use", async () => {
    const { fs, user } = renderShell();
    await user.click(await screen.findByRole("button", { name: "Story bible" }));
    await user.click(screen.getByRole("button", { name: "Add Theme" }));
    await user.type(screen.getByLabelText("Theme"), "Trust is earned in winter.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Trust is earned in winter.")).toBeInTheDocument();
    const bible = fs.files["Stories/Saltglass/Bible.md"];
    expect(bible).toMatch(/^---\nskaldleaf: bible\nstory: Saltglass\n---\n/);
    expect(bible).toContain("## Theme\n\nTrust is earned in winter.\n");
    expect(screen.queryByRole("button", { name: "Add Theme" })).not.toBeInTheDocument();
  });

  it("bible edits an existing section", async () => {
    const files = { ...sampleFiles(), "Stories/Saltglass/Bible.md": "---\nskaldleaf: bible\nstory: Saltglass\n---\n## World\n\nOne furnace.\n\n## Theme\n\nTrust.\n" };
    const { fs, user } = renderShell(files);
    await user.click(await screen.findByRole("button", { name: "Story bible" }));
    await user.click(await screen.findByRole("button", { name: "Edit World" }));
    const box = screen.getByLabelText("World");
    await user.clear(box);
    await user.type(box, "Two furnaces, one fuel.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Two furnaces, one fuel.")).toBeInTheDocument();
    expect(fs.files["Stories/Saltglass/Bible.md"]).toContain("## World\n\nTwo furnaces, one fuel.\n\n## Theme\n\nTrust.\n");
  });

  describe("idea strength", () => {
    it("shows pitch readiness and says it isn't a verdict on quality", async () => {
      renderShell();
      const box = await screen.findByRole("region", { name: /^Pitch-ready/ });
      expect(box).toHaveTextContent("Pitch-ready: 1 of 7");
      expect(box).toHaveTextContent("This checks what readers expect to see, not how good the story is.");
      expect(box).toHaveTextContent("Write a synopsis of at least 150 words, ending included.");
    });

    it("lets the writer rate the idea, replacing Claude's rating", async () => {
      const files = sampleFiles();
      files[SALTGLASS] = files[SALTGLASS].replace("created:", "promise: develop\npromise_by: Claude\npromise_on: 2026-12-06\ncreated:");
      const { fs, user } = renderShell(files);
      const box = await screen.findByRole("region", { name: "Promise" });
      expect(box).toHaveTextContent("Rated by Claude on 2026-12-06. Feedback, not a forecast. Your choice replaces it.");
      expect(screen.getByRole("button", { name: "Develop" })).toHaveAttribute("aria-pressed", "true");
      await user.click(screen.getByRole("button", { name: "Push" }));
      await vi.waitFor(() => expect(fs.files[SALTGLASS]).toContain("promise: push\npromise_by: writer\n"));
      expect(await screen.findByText("Your rating.")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Clear rating" }));
      await vi.waitFor(() => expect(fs.files[SALTGLASS]).not.toContain("promise"));
    });
  });

  describe("second opinion", () => {
    const GOOD = { promise: "push", strengths: ["A clear rivalry"], risks: ["Familiar setup"], backers: ["Regional film funds"], next_step: "Sharpen the hook." };

    it("isn't offered until it's turned on in Tweaks", async () => {
      mockCommands({ opinion_key_present: () => true });
      renderShell();
      await screen.findByRole("region", { name: "Promise" });
      expect(screen.queryByRole("button", { name: "Ask for a second opinion" })).not.toBeInTheDocument();
    });

    it("shows what will be sent, sends only on confirm, and writes the assessment", async () => {
      storeData.set("opinion", true);
      mockCommands({ opinion_key_present: () => true, opinion_ask: () => GOOD });
      const { fs, user } = renderShell();
      await user.click(await screen.findByRole("button", { name: "Ask for a second opinion" }));
      const preview = screen.getByRole("region", { name: "What will be sent to Claude" });
      expect(preview).toHaveTextContent("Saltglass");
      expect(preview).toHaveTextContent("Two rival glassblowers in a fading harbor town are forced to share a single furnace for one long winter.");
      expect(callsTo("opinion_ask")).toEqual([]);
      await user.click(within(preview).getByRole("button", { name: "Send to Claude" }));
      expect(callsTo("opinion_ask")).toHaveLength(1);
      expect(callsTo("opinion_ask")[0].pitch).toMatchObject({ title: "Saltglass", form: "TV pilot" });
      await vi.waitFor(() => expect(fs.files[SALTGLASS]).toMatch(/## Notes\n\n\*AI-suggested:\* \*\*Second opinion \(\d{4}-\d\d-\d\d\):\*\* Push\./));
      expect(fs.files[SALTGLASS]).not.toContain("promise:");
      await user.click(await screen.findByRole("button", { name: "Use this rating" }));
      await vi.waitFor(() => expect(fs.files[SALTGLASS]).toContain("promise: push\npromise_by: Claude\n"));
    });

    it("says what went wrong and writes nothing", async () => {
      storeData.set("opinion", true);
      mockCommands({
        opinion_key_present: () => true,
        opinion_ask: () => {
          throw "BadKey: Claude didn't accept that API key";
        },
      });
      const { fs, user } = renderShell();
      const before = fs.files[SALTGLASS];
      await user.click(await screen.findByRole("button", { name: "Ask for a second opinion" }));
      await user.click(screen.getByRole("button", { name: "Send to Claude" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Claude didn't accept that API key.");
      expect(fs.files[SALTGLASS]).toBe(before);
    });
  });
});
