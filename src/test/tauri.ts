// Test doubles for the Tauri bridge. Each test file mocks the modules with these.
import { vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";

export const storeData = new Map<string, unknown>();

export class MemoryStore {
  constructor(_path: string, _options?: unknown) {}
  async get<T>(key: string): Promise<T | undefined> {
    return storeData.get(key) as T | undefined;
  }
  async set(key: string, value: unknown) {
    storeData.set(key, structuredClone(value));
  }
  async save() {}
}

// Handlers throw strings, the way Rust command errors arrive ("Code: message").
type Handler = (args: Record<string, unknown>) => unknown;

export function mockCommands(handlers: Record<string, Handler>) {
  vi.mocked(invoke).mockImplementation(async (cmd: string, args?: unknown) => {
    const h = handlers[cmd];
    if (!h) throw `Unexpected: ${cmd}`;
    return h((args ?? {}) as Record<string, unknown>);
  });
}

export const callsTo = (cmd: string) =>
  vi.mocked(invoke).mock.calls.filter((c) => c[0] === cmd).map((c) => c[1] as Record<string, unknown>);
