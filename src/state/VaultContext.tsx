import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { flushAll } from "./pending";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Story, StoryProblem } from "../domain/types";
import { TauriFs, type VaultFs } from "../storage/fs";
import { CONFIG_PATH, parseConfig, type Layout, type VaultConfig } from "../storage/layout";
import { vaultTarget } from "../storage/names";
import { listStories } from "../storage/stories";
import { APP_VERSION } from "../version";
import { addRecent, loadRecent, removeRecent } from "./settings";

export type VaultStatus = "loading" | "welcome" | "setup" | "missing" | "open";

export const MESSAGES = {
  NotEmpty: "That folder isn't empty. Choose an empty folder or a new location so Skaldleaf doesn't mix its files with anything else.",
  NotAVault: "This folder isn't a Skaldleaf vault. Create a new vault, or choose another folder.",
  BadConfig: "This vault's settings file (.skaldleaf/vault.json) can't be read. Check the file, or choose another folder.",
  InsideVault: "That location is inside another vault (it has an .obsidian or .skaldleaf folder). Choose a location outside it so Skaldleaf doesn't mix its files with anything else.",
  NotAbsolute: "Type a full path starting with / or ~, or use Choose….",
};

const missingMessage = (path: string) => `Skaldleaf can't find the vault at ${path}. It may have been moved or renamed.`;

function messageFor(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  const code = text.split(":")[0] as keyof typeof MESSAGES;
  return MESSAGES[code] ?? `Skaldleaf couldn't finish that. ${text}`;
}

interface VaultInfo {
  path: string;
  name: string;
}

interface State {
  status: VaultStatus;
  /** The open vault's folder; momentum keys its app-side cache by it. */
  path?: string;
  /** True once the open vault's stories have been listed (an empty list included). */
  listed?: boolean;
  config?: VaultConfig;
  fs?: VaultFs;
  missingPath?: string;
  error?: string;
  stories: Story[];
  problems: StoryProblem[];
}

export interface VaultValue extends State {
  recent: string[];
  missingMessage?: string;
  refresh(): Promise<void>;
  startSetup(): void;
  cancelSetup(): void;
  createVault(dir: string, name: string, layout: Layout, obsidian: boolean): Promise<void>;
  /** Opens `dir`, or asks for a folder when it's omitted. Resolves true if a vault opened. */
  openVault(dir?: string): Promise<boolean>;
  forgetRecent(path: string): Promise<void>;
  closeVault(): Promise<void>;
}

const Ctx = createContext<VaultValue | null>(null);

export function useVault(): VaultValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useVault must be used inside <VaultProvider>");
  return v;
}

const EMPTY = { stories: [], problems: [] };

export function VaultProvider({ children, initialFs, initialConfig }: { children: ReactNode; initialFs?: VaultFs; initialConfig?: VaultConfig }) {
  const preset = !!(initialFs && initialConfig);
  const [state, setState] = useState<State>(preset ? { status: "open", path: initialConfig?.name, fs: initialFs, config: initialConfig, ...EMPTY } : { status: "loading", ...EMPTY });
  const [recent, setRecent] = useState<string[]>([]);
  const launched = useRef(false);

  const syncRecent = useCallback(async () => setRecent(await loadRecent()), []);

  const show = useCallback(async (fs: VaultFs, config: VaultConfig, path: string) => {
    const { stories, problems } = await listStories(fs, config.layout);
    setState({ status: "open", path, listed: true, fs, config, stories, problems });
  }, []);

  const openPath = useCallback(
    async (dir: string, fromRecent: boolean): Promise<boolean> => {
      let info: VaultInfo;
      try {
        info = await invoke<VaultInfo>("vault_open", { dir });
      } catch (e) {
        // Only a failed open decides that a recent vault is missing.
        const notFound = String(e instanceof Error ? e.message : e).startsWith("NotFound");
        if (fromRecent && notFound) setState({ status: "missing", missingPath: dir, ...EMPTY });
        else setState((s) => ({ ...s, status: s.status === "loading" ? "welcome" : s.status, error: messageFor(e) }));
        return false;
      }
      const fs = new TauriFs();
      let config: VaultConfig;
      try {
        config = parseConfig(await fs.read(CONFIG_PATH));
      } catch {
        await invoke("vault_close").catch(() => undefined);
        setState((s) => ({ ...s, status: s.status === "loading" ? "welcome" : s.status, error: MESSAGES.BadConfig }));
        return false;
      }
      await addRecent(info.path);
      await syncRecent();
      try {
        await show(fs, config, info.path);
      } catch (e) {
        setState({ status: "open", path: info.path, listed: true, fs, config, ...EMPTY, error: messageFor(e) });
      }
      return true;
    },
    [show, syncRecent],
  );

  useEffect(() => {
    if (preset && initialFs && initialConfig) void show(initialFs, initialConfig, initialConfig.name);
    // Runs once: the preset vault is fixed for the provider's lifetime.
  }, []);

  useEffect(() => {
    if (preset || launched.current) return;
    launched.current = true;
    (async () => {
      const list = await loadRecent();
      setRecent(list);
      if (!list[0] || !(await openPath(list[0], true))) setState((s) => (s.status === "loading" ? { ...s, status: "welcome" } : s));
    })();
  }, [preset, openPath]);

  const refresh = useCallback(async () => {
    if (state.status !== "open" || !state.fs || !state.config) return;
    await show(state.fs, state.config, state.path ?? state.config.name).catch((e) => setState((s) => ({ ...s, error: messageFor(e) })));
  }, [state.status, state.fs, state.config, state.path, show]);

  useEffect(() => {
    if (state.status !== "open") return;
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [state.status, refresh]);

  const value: VaultValue = {
    ...state,
    recent,
    missingMessage: state.missingPath ? missingMessage(state.missingPath) : undefined,
    refresh,
    startSetup: () => setState({ status: "setup", ...EMPTY }),
    cancelSetup: () => setState({ status: "welcome", ...EMPTY }),
    async createVault(dir, name, layout, obsidian) {
      const target = vaultTarget(dir, name);
      try {
        const info = await invoke<VaultInfo>("vault_create", { dir: target });
        const fs = new TauriFs();
        const config: VaultConfig = { skaldleaf: 1, name: name.trim(), layout: { ...layout }, createdWith: APP_VERSION };
        await fs.write(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, { createNew: true });
        if (obsidian) await fs.write(".obsidian/app.json", `${JSON.stringify({ showUnsupportedFiles: true }, null, 2)}\n`, { createNew: true });
        await addRecent(info.path);
        await syncRecent();
        setState({ status: "open", path: info.path, listed: true, fs, config, ...EMPTY });
      } catch (e) {
        setState((s) => ({ ...s, error: messageFor(e) }));
      }
    },
    async openVault(dir) {
      if (dir) return openPath(dir, true);
      const chosen = await open({ directory: true, multiple: false, title: "Open a Skaldleaf vault" });
      return typeof chosen === "string" ? openPath(chosen, false) : false;
    },
    async forgetRecent(path) {
      await removeRecent(path);
      await syncRecent();
      setState((s) => (s.status === "missing" && s.missingPath === path ? { status: "welcome", ...EMPTY } : s));
    },
    async closeVault() {
      await flushAll();
      await invoke("vault_close").catch(() => undefined);
      setState({ status: "welcome", ...EMPTY });
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
