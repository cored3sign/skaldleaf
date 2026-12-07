import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { callsTo, mockCommands, storeData } from "../test/tauri";
import { motionOK } from "./motion";
import { Tweaks } from "./Tweaks";
import { ToastProvider, useToast } from "./Toast";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-store", async () => ({ LazyStore: (await import("../test/tauri")).MemoryStore }));

beforeEach(() => {
  storeData.clear();
  document.body.dataset.theme = "day";
  document.body.dataset.motion = "full";
});

describe("Tweaks", () => {
  it("switches theme and motion and remembers them", async () => {
    const user = userEvent.setup();
    render(<Tweaks />);
    await user.click(screen.getByRole("button", { name: "Tweaks" }));
    await user.click(screen.getByRole("button", { name: "Night chart" }));
    expect(document.body.dataset.theme).toBe("night");
    expect(screen.getByRole("button", { name: "Night chart" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Calm" }));
    expect(document.body.dataset.motion).toBe("calm");
    expect(motionOK()).toBe(false);
    await waitFor(() => expect(storeData.get("look")).toEqual({ theme: "night", motion: "calm" }));
  });

  it("applies the remembered look on start", async () => {
    storeData.set("look", { theme: "night", motion: "full" });
    render(<Tweaks />);
    await waitFor(() => expect(document.body.dataset.theme).toBe("night"));
  });
});

function Announcer() {
  const toast = useToast();
  return <button onClick={() => toast("Stage surveyed: Story foundation.", "flag")}>Announce</button>;
}

describe("toasts", () => {
  it("announce in a polite live region", async () => {
    const user = userEvent.setup();
    render(<ToastProvider><Announcer /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "Announce" }));
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("Stage surveyed: Story foundation.");
  });

  it("keeps the second opinion off until turned on, and sends the key to the Keychain", async () => {
    let saved = false;
    mockCommands({ opinion_key_present: () => saved, opinion_key_save: () => void (saved = true), opinion_key_forget: () => void (saved = false) });
    const user = userEvent.setup();
    render(<Tweaks />);
    await user.click(screen.getByRole("button", { name: "Tweaks" }));
    expect(screen.getByRole("button", { name: "Off" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByLabelText("Claude API key")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "On" }));
    await waitFor(() => expect(storeData.get("opinion")).toBe(true));
    await user.type(await screen.findByLabelText("Claude API key"), "sk-ant-test");
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect(callsTo("opinion_key_save")).toEqual([{ key: "sk-ant-test" }]);
    expect(await screen.findByText("Key saved in your Keychain.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Claude API key")).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain("sk-ant-test");
    expect(JSON.stringify([...storeData.values()])).not.toContain("sk-ant-test");
    await user.click(screen.getByRole("button", { name: "Forget key" }));
    expect(await screen.findByLabelText("Claude API key")).toHaveValue("");
  });
});
