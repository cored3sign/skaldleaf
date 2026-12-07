// Momentum (docs/superpowers/specs/2026-12-06-momentum-design.md): what each story's files show, what looks done,
// what's due, and the logbook of wins. Loaded in the background when a vault opens; children never wait for it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { today } from "../domain/dates";
import { lookDone } from "../domain/evidence";
import { factsOf, type StoryFacts } from "../domain/facts";
import type { LogEntry } from "../domain/logbook";
import { openDeadlines, type Deadline } from "../domain/reach";
import { outsideCredit, takeSnapshot } from "../domain/snapshot";
import type { Story } from "../domain/types";
import type { Habit } from "../domain/week";
import { readLogbook, writeWins } from "../storage/logbook";
import { loadProject } from "../storage/project";
import { useToast } from "../ui/Toast";
import { loadHabit, loadSnapshot, saveHabit, saveSnapshot } from "./settings";
import { useVault } from "./VaultContext";

export type WinSize = "small" | "medium" | "big";
export interface Win {
  size: WinSize;
  /** The story's title as the logbook shows it ("Library" for library items). */
  story: string;
  /** The story's key, so its page can celebrate. */
  key?: string;
  text: string;
  /** What the toast says; the log text when omitted. */
  toast?: string;
  /** The page already played its own moment (surveying a stage plants a stake). */
  celebrated?: boolean;
}

export interface MomentumValue {
  ready: boolean;
  facts: Record<string, StoryFacts>;
  suggested: Record<string, string[]>;
  deadlines: Record<string, Deadline[]>;
  /** Newest first. */
  log: LogEntry[];
  /** Outside work credited on this open; [] when nothing changed; null on the first visit. */
  welcome: LogEntry[] | null;
  habit: Habit | null;
  lastWin: { win: Win; n: number } | null;
  record(wins: Win[]): Promise<void>;
  dismissWelcome(): void;
  setHabit(habit: Habit | null): Promise<void>;
}

const NONE: MomentumValue = {
  ready: false,
  facts: {},
  suggested: {},
  deadlines: {},
  log: [],
  welcome: null,
  habit: null,
  lastWin: null,
  record: async () => {},
  dismissWelcome: () => {},
  setHabit: async () => {},
};

const Ctx = createContext<MomentumValue>(NONE);
/** Outside a MomentumProvider (some tests), everything is empty and recording does nothing. */
export const useMomentum = () => useContext(Ctx);

const SIZE: Record<WinSize, number> = { small: 0, medium: 1, big: 2 };
const BATCH = 8;

interface Loaded {
  facts: Record<string, StoryFacts>;
  suggested: Record<string, string[]>;
  deadlines: Record<string, Deadline[]>;
}

export function MomentumProvider({ children }: { children: ReactNode }) {
  const { status, fs, config, path, stories, listed } = useVault();
  const toast = useToast();
  const [loaded, setLoaded] = useState<Loaded & { ready: boolean }>({ facts: {}, suggested: {}, deadlines: {}, ready: false });
  const [log, setLog] = useState<LogEntry[]>([]);
  const [welcome, setWelcome] = useState<LogEntry[] | null>(null);
  const [habit, setHabitState] = useState<Habit | null>(null);
  const [lastWin, setLastWin] = useState<MomentumValue["lastWin"]>(null);
  const seen = useRef<string | null>(null);
  // The vault whose first-open credit is still owed: kept until a load finishes, so a refresh mid-load can't skip it.
  const owed = useRef<string | null>(null);
  const run = useRef(0);
  // Logbook writes read, change and write the file, so they go one at a time.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const append = useCallback(
    (entries: LogEntry[]) => {
      if (!fs || !config) return Promise.resolve();
      const job = queue.current.then(() => writeWins(fs, config.layout, entries));
      queue.current = job.catch(() => {});
      return job;
    },
    [fs, config],
  );

  useEffect(() => {
    if (status !== "open" || !fs || !config || !path || !listed) {
      seen.current = null;
      owed.current = null;
      setLoaded({ facts: {}, suggested: {}, deadlines: {}, ready: false });
      setLog([]);
      setWelcome(null);
      return;
    }
    if (seen.current !== path) {
      seen.current = path;
      owed.current = path;
    }
    const mine = ++run.current;
    const vault = path;
    (async () => {
      const now = today();
      const out: Loaded = { facts: {}, suggested: {}, deadlines: {} };
      for (let i = 0; i < stories.length; i += BATCH) {
        await Promise.all(
          stories.slice(i, i + BATCH).map(async (s: Story) => {
            try {
              const p = await loadProject(fs, config.layout, s);
              const f = factsOf(p);
              out.facts[s.key] = f;
              out.suggested[s.key] = lookDone(s, f);
              out.deadlines[s.key] = openDeadlines(s.key, p.submissions, now);
            } catch {
              // A story that can't be read simply has no facts this time.
            }
          }),
        );
        if (mine !== run.current) return;
      }
      const next = takeSnapshot(stories, out.facts);
      if (owed.current === vault) {
        owed.current = null;
        const prev = await loadSnapshot(vault);
        const credit = outsideCredit(prev, next, now);
        await append(credit).catch(() => {});
        setWelcome(prev ? credit : null);
        setHabitState(await loadHabit(vault));
      }
      const entries = await readLogbook(fs, config.layout).catch(() => [] as LogEntry[]);
      await saveSnapshot(vault, next);
      if (mine !== run.current) return;
      setLog(entries);
      setLoaded({ ...out, ready: true });
    })();
  }, [status, fs, config, path, stories, listed, append]);

  const record = useCallback(
    async (wins: Win[]) => {
      if (!fs || !config || wins.length === 0) return;
      const date = today();
      const entries = wins.map((w) => ({ date, story: w.story, text: w.text }));
      await append(entries);
      setLog((l) => [...[...entries].reverse(), ...l]);
      const top = wins.reduce((a, b) => (SIZE[b.size] > SIZE[a.size] ? b : a));
      toast(top.toast ?? top.text, top.size === "small" ? "check" : "flag");
      setLastWin((w) => ({ win: top, n: (w?.n ?? 0) + 1 }));
    },
    [fs, config, toast, append],
  );

  const setHabit = useCallback(
    async (h: Habit | null) => {
      if (!path) return;
      await saveHabit(path, h);
      setHabitState(h);
    },
    [path],
  );

  const value = useMemo<MomentumValue>(
    () => ({ ...loaded, log, welcome, habit, lastWin, record, setHabit, dismissWelcome: () => setWelcome(null) }),
    [loaded, log, welcome, habit, lastWin, record, setHabit],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
