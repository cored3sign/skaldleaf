// The other half of the quit handshake in src-tauri/src/quit.rs: when the window closes or the app quits,
// Rust waits while the page saves what's pending, then the page tells it to go ahead.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { flushAll } from "./pending";

export async function handleQuitRequest(call: (cmd: string) => Promise<unknown> = invoke): Promise<void> {
  await flushAll();
  await call("app_quit");
}

/** Listens for the app's quit request; does nothing outside Tauri (tests, a plain browser). */
export function installQuitHandler(): void {
  if (!("__TAURI_INTERNALS__" in window)) return;
  void listen("skaldleaf://quit-requested", () => void handleQuitRequest());
}
