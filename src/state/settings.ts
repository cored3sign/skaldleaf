// App settings (plugin-store `settings.json` in the app's data folder). Never stored in a vault.
import { LazyStore } from "@tauri-apps/plugin-store";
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
