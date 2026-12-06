// Invented sample data only (AGENTS.md §1). The same sample world as the prototype.
import { PRESETS, type VaultConfig } from "../storage/layout";

export const sampleConfig = (): VaultConfig => ({ skaldleaf: 1, name: "Harbor Stories", layout: PRESETS.byStory, createdWith: "0.1.0" });

const story = (title: string, format: string, form: string, stage: number, logline: string) =>
  `---\nskaldleaf: story\ntitle: ${title}\nformat: ${format}\nform: ${form}\nstage: ${stage}\nlogline: ${logline}\ncreated: 2026-12-05\n---\n## Synopsis\n\n## Notes\n`;

export function sampleFiles(): Record<string, string> {
  return {
    ".skaldleaf/vault.json": JSON.stringify(sampleConfig(), null, 2),
    "Stories/The Lighthouse Ledger/The Lighthouse Ledger.md": story("The Lighthouse Ledger", "film", "Feature film", 2, "When a by-the-book harbor clerk finds a ship logged as arrived hours before it exists, she has one night to decide whether to correct the record or sail out to meet it."),
    "Stories/Saltglass/Saltglass.md": story("Saltglass", "film", "TV pilot", 3, "Two rival glassblowers in a fading harbor town are forced to share a single furnace for one long winter."),
    "Stories/Lanternfall/Lanternfall.md": story("Lanternfall", "game", "Narrative adventure", 1, "Guide the last lamplighter through a darkened city where every lamp you relight restores someone's lost memory."),
  };
}
