import { safeName } from "./names";

/** Every kind of file a Skaldleaf vault holds. Order is the order shown in setup. */
export const FILE_KINDS = ["overview", "bible", "characters", "scenes", "notes", "draft", "assets", "exports", "library", "universe"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export type Layout = Record<FileKind, string>;

export const KIND_LABELS: Record<FileKind, string> = {
  overview: "Story overview",
  bible: "Story bible",
  characters: "Characters",
  scenes: "Scenes",
  notes: "Project notes",
  draft: "Screenplay draft",
  assets: "Assets",
  exports: "Exports",
  library: "Library",
  universe: "Universes",
};

/** Presets from docs/design.md §6.2. */
export const PRESETS: { byStory: Layout; byType: Layout } = {
  byStory: {
    overview: "Stories/{story}/{story}.md",
    bible: "Stories/{story}/Bible.md",
    characters: "Stories/{story}/Characters.md",
    scenes: "Stories/{story}/Scenes.md",
    notes: "Stories/{story}/Notes.md",
    draft: "Stories/{story}/{story}.fountain",
    assets: "Stories/{story}/Assets/",
    exports: "Stories/{story}/Exports/",
    library: "Library/",
    universe: "Universes/{universe}.md",
  },
  byType: {
    overview: "Stories/{story}.md",
    bible: "Bibles/{story} Bible.md",
    characters: "Characters/{story} Characters.md",
    scenes: "Scenes/{story} Scenes.md",
    notes: "Notes/{story} Notes.md",
    draft: "Scripts/{story}.fountain",
    assets: "Assets/{story}/",
    exports: "Exports/{story}/",
    library: "Library/",
    universe: "Universes/{universe}.md",
  },
};

export const CONFIG_PATH = ".skaldleaf/vault.json";

export interface VaultConfig {
  skaldleaf: 1;
  name: string;
  layout: Layout;
  createdWith: string;
}

export interface LayoutIssue {
  kind: FileKind;
  message: string;
}

const PER_STORY: ReadonlySet<FileKind> = new Set(["overview", "bible", "characters", "scenes", "notes", "draft", "assets", "exports"]);
const FOLDERS: ReadonlySet<FileKind> = new Set(["assets", "exports", "library"]);

function ending(kind: FileKind): string {
  return FOLDERS.has(kind) ? "/" : kind === "draft" ? ".fountain" : ".md";
}

function firstIssue(kind: FileKind, p: string): string | null {
  const segments = p.split("/");
  if (!p || p.startsWith("/") || p.startsWith("~") || p.includes("\\") || segments.includes("..")) return "must stay inside the vault";
  if (segments[0] === ".skaldleaf" || segments[0] === ".obsidian") return "uses a reserved folder";
  if (PER_STORY.has(kind) && !p.includes("{story}")) return "needs {story}";
  if (kind === "universe" && !p.includes("{universe}")) return "needs {universe}";
  const end = ending(kind);
  if (!p.endsWith(end)) return end === "/" ? "folders must end with /" : `must end with ${end}`;
  return null;
}

/** One issue at most per kind, most fundamental first. */
export function validateLayout(l: Layout): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  const seen = new Map<string, FileKind>();
  for (const kind of FILE_KINDS) {
    const message = firstIssue(kind, l[kind]);
    if (message) {
      issues.push({ kind, message });
      continue;
    }
    const path = resolvePath(l, kind, { story: "Sample", universe: "Sample" }).toLowerCase();
    const other = seen.get(path);
    if (other) issues.push({ kind, message: `same file as ${KIND_LABELS[other]}` });
    else seen.set(path, kind);
  }
  return issues;
}

export function resolvePath(l: Layout, kind: FileKind, vars: { story?: string; universe?: string }): string {
  return l[kind].replace(/\{(story|universe)\}/g, (_, name: "story" | "universe") => {
    const value = vars[name];
    if (value === undefined) throw new Error(`${KIND_LABELS[kind]} needs a ${name} name`);
    return safeName(value, new Set());
  });
}

interface TreeNode {
  folders: Map<string, TreeNode>;
  files: Set<string>;
}

/** A text tree of what the layout produces for the given story names. */
export function previewTree(l: Layout, stories: string[]): string {
  const root: TreeNode = { folders: new Map(), files: new Set() };
  const add = (path: string) => {
    const parts = path.split("/");
    const isFolder = path.endsWith("/");
    if (isFolder) parts.pop();
    let node = root;
    parts.forEach((part, i) => {
      if (i === parts.length - 1 && !isFolder) {
        node.files.add(part);
        return;
      }
      if (!node.folders.has(part)) node.folders.set(part, { folders: new Map(), files: new Set() });
      node = node.folders.get(part)!;
    });
  };
  for (const story of stories) for (const kind of PER_STORY) add(resolvePath(l, kind, { story }));
  add(l.library);
  const universeDir = l.universe.slice(0, l.universe.lastIndexOf("/") + 1);
  if (universeDir) add(universeDir);

  const lines: string[] = [];
  const render = (node: TreeNode, depth: number) => {
    const pad = "  ".repeat(depth);
    for (const name of [...node.folders.keys()].sort((a, b) => a.localeCompare(b))) {
      lines.push(`${pad}${name}/`);
      render(node.folders.get(name)!, depth + 1);
    }
    for (const name of [...node.files].sort((a, b) => a.localeCompare(b))) lines.push(`${pad}${name}`);
  };
  render(root, 0);
  return lines.join("\n");
}

/** True for an object with a string pattern for every file kind (e.g. read back from settings). */
export function isLayout(v: unknown): v is Layout {
  return !!v && typeof v === "object" && FILE_KINDS.every((k) => typeof (v as Record<string, unknown>)[k] === "string");
}

/** Parses `.skaldleaf/vault.json`; throws if it isn't a Skaldleaf vault config. */
export function parseConfig(text: string): VaultConfig {
  const v = JSON.parse(text) as Partial<VaultConfig>;
  if (v?.skaldleaf !== 1 || typeof v.name !== "string" || !isLayout(v.layout)) throw new Error("BadConfig: the vault settings file can't be read");
  return { skaldleaf: 1, name: v.name, layout: v.layout, createdWith: typeof v.createdWith === "string" ? v.createdWith : "" };
}
