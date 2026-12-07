// App settings (plugin-store `settings.json` in the app's data folder). Never stored in a vault.
import { LazyStore } from "@tauri-apps/plugin-store";
import type { Snapshot } from "../domain/snapshot";
import type { Habit } from "../domain/week";
import { isLayout, type Layout } from "../storage/layout";

const store = new LazyStore("settings.json");
const MAX_RECENT = 8;

async function put(key: string, value: unknown) {
  await store.set(key, value);
  await store.save();
}

export async function loadRecent(): Promise<string[]> {
  const v = await store.get<unknown>("recent");
  return Array.isArray(v) ? v.filter((p): p is string => typeof p === "string") : [];
}

export async function addRecent(path: string): Promise<void> {
  const rest = (await loadRecent()).filter((p) => p !== path);
  await put("recent", [path, ...rest].slice(0, MAX_RECENT));
}

export async function removeRecent(path: string): Promise<void> {
  await put("recent", (await loadRecent()).filter((p) => p !== path));
}

export async function loadTemplates(): Promise<Record<string, Layout>> {
  const v = await store.get<unknown>("templates");
  if (!v || typeof v !== "object") return {};
  return Object.fromEntries(Object.entries(v).filter(([, l]) => isLayout(l))) as Record<string, Layout>;
}

export async function saveTemplate(name: string, layout: Layout): Promise<void> {
  await put("templates", { ...(await loadTemplates()), [name]: { ...layout } });
}

export interface Look {
  theme: "day" | "night";
  motion: "full" | "calm";
}

export async function loadLook(): Promise<Look> {
  const v = (await store.get<unknown>("look")) as Partial<Look> | undefined;
  return {
    theme: v?.theme === "night" ? "night" : "day",
    motion: v?.motion === "calm" ? "calm" : "full",
  };
}

export async function saveLook(look: Look): Promise<void> {
  await put("look", { ...look });
}

// Per-vault momentum state, keyed by the vault's path. The snapshot is a cache: losing it costs one session of outside credit.
async function perVault<T>(key: string): Promise<Record<string, T>> {
  const v = await store.get<unknown>(key);
  return v && typeof v === "object" ? (v as Record<string, T>) : {};
}

export async function loadSnapshot(vault: string): Promise<Snapshot | null> {
  return (await perVault<Snapshot>("snapshots"))[vault] ?? null;
}

export async function saveSnapshot(vault: string, snapshot: Snapshot): Promise<void> {
  await put("snapshots", { ...(await perVault<Snapshot>("snapshots")), [vault]: snapshot });
}

export async function loadHabit(vault: string): Promise<Habit | null> {
  const h = (await perVault<Habit>("habits"))[vault];
  return h && Number.isFinite(h.n) && h.n > 0 && (h.unit === "pages" || h.unit === "words") ? { n: h.n, unit: h.unit } : null;
}

export async function saveHabit(vault: string, habit: Habit | null): Promise<void> {
  const all = await perVault<Habit>("habits");
  if (habit) all[vault] = { n: habit.n, unit: habit.unit };
  else delete all[vault];
  await put("habits", all);
}

/** The second opinion is off until the writer turns it on. The key itself lives in the Keychain, never here. */
export async function loadOpinionOn(): Promise<boolean> {
  return (await store.get<unknown>("opinion")) === true;
}

export async function saveOpinionOn(on: boolean): Promise<void> {
  await put("opinion", on);
}
