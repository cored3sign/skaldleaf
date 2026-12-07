import { appendToLogbook, parseLogbook, type LogEntry } from "../domain/logbook";
import type { VaultFs } from "./fs";
import type { Layout } from "./layout";

export async function readLogbook(fs: VaultFs, layout: Layout): Promise<LogEntry[]> {
  if (!(await fs.exists(layout.logbook))) return [];
  return parseLogbook(await fs.read(layout.logbook));
}

/** Adds the entries to the logbook, creating it on the first win. */
export async function writeWins(fs: VaultFs, layout: Layout, entries: LogEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const exists = await fs.exists(layout.logbook);
  const text = exists ? await fs.read(layout.logbook) : null;
  await fs.write(layout.logbook, appendToLogbook(text, entries), exists ? undefined : { createNew: true });
}
