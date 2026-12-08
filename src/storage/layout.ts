import { safeName } from "./names";

/** Every kind of file a Skaldleaf vault holds. Order is the order shown in setup. */
export const FILE_KINDS = ["overview", "bible", "characters", "scenes", "plotlines", "notes", "draft", "assets", "exports", "library", "universe", "logbook"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export type Layout = Record<FileKind, string>;

export const KIND_LABELS: Record<FileKind, string> = {
  overview: "Story overview",
  bible: "Story bible",
  characters: "Characters",
  scenes: "Scenes",
  plotlines: "Plotlines",
  notes: "Project notes",
  draft: "Screenplay draft",
  assets: "Assets",
  exports: "Exports",
  library: "Library",
  universe: "Universes",
  logbook: "Logbook",
};

/** Presets from docs/design.md §6.2. */
export const PRESETS: { byStory: Layout; byType: Layout } = {
  byStory: {
    overview: "Stories/{story}/{story}.md",
    bible: "Stories/{story}/Bible.md",
    characters: "Stories/{story}/Characters.md",
    scenes: "Stories/{story}/Scenes.md",
    plotlines: "Stories/{story}/Plotlines.md",
    notes: "Stories/{story}/Notes.md",
    draft: "Stories/{story}/{story}.fountain",
    assets: "Stories/{story}/Assets/",
    exports: "Stories/{story}/Exports/",
    library: "Library/",
    universe: "Universes/{universe}.md",
    logbook: "Logbook.md",
  },
  byType: {
    overview: "Stories/{story}.md",
    bible: "Bibles/{story} Bible.md",
    characters: "Characters/{story} Characters.md",
    scenes: "Scenes/{story} Scenes.md",
    plotlines: "Plotlines/{story} Plotlines.md",
    notes: "Notes/{story} Notes.md",
    draft: "Scripts/{story}.fountain",
    assets: "Assets/{story}/",
    exports: "Exports/{story}/",
    library: "Library/",
    universe: "Universes/{universe}.md",
    logbook: "Logbook.md",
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

export const PER_STORY_KINDS: readonly FileKind[] = ["overview", "bible", "characters", "scenes", "plotlines", "notes", "draft", "assets", "exports"];
const PER_STORY: ReadonlySet<FileKind> = new Set(PER_STORY_KINDS);
const FOLDERS: ReadonlySet<FileKind> = new Set(["assets", "exports", "library"]);

function ending(kind: FileKind): string {
  return FOLDERS.has(kind) ? "/" : kind === "draft" ? ".fountain" : ".md";
}

const RESERVED = new Set([".skaldleaf", ".obsidian"]);

function firstIssue(kind: FileKind, p: string): string | null {
  const segments = p.split("/");
  if (!p || p.startsWith("/") || p.startsWith("~") || p.includes("\\") || segments.includes("..")) return "must stay inside the vault";
  if (segments.some((s) => RESERVED.has(s.toLowerCase()))) return "uses a reserved folder";
  const named = p.endsWith("/") ? segments.slice(0, -1) : segments;
  if (named.some((s) => s === "" || s.startsWith("."))) return "folder names can't be empty or start with a dot";
  if (PER_STORY.has(kind) && !p.includes("{story}")) return "needs {story}";
  if (kind === "universe" && !p.includes("{universe}")) return "needs {universe}";
  if (kind !== "universe" && p.includes("{universe}")) return "can't use {universe}";
  if (!PER_STORY.has(kind) && p.includes("{story}")) return "can't use {story}";
  const end = ending(kind);
  if (!p.endsWith(end)) return end === "/" ? "folders must end with /" : `must end with ${end}`;
  return null;
}

/** One issue at most per kind, most fundamental first. */
export function validateLayout(l: Layout): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  const valid: [FileKind, string][] = [];
  const sample = { story: "Sample", universe: "Sample" };
  for (const kind of FILE_KINDS) {
    const message = firstIssue(kind, l[kind]);
    if (message) {
      issues.push({ kind, message });
      continue;
    }
    const path = resolvePath(l, kind, sample);
    const lower = path.toLowerCase();
    const isFile = (q: string) => !q.endsWith("/");
    const same = valid.find(([, q]) => q.toLowerCase() === lower);
    const nested = valid.find(([, q]) => {
      const ql = q.toLowerCase();
      return (isFile(path) && ql.startsWith(`${lower}/`)) || (isFile(q) && lower.startsWith(`${ql}/`));
    });
    if (same) issues.push({ kind, message: `same file as ${KIND_LABELS[same[0]]}` });
    else if (nested) issues.push({ kind, message: `conflicts with ${KIND_LABELS[nested[0]]}` });
    else valid.push([kind, path]);
  }
  // Another file must never look like some story's overview, or it would be listed as a story.
  if (!issues.some((i) => i.kind === "overview")) {
    const overview = overviewMatcher(l);
    for (const [kind, path] of valid) {
      if (kind !== "overview" && !path.endsWith("/") && overview.test(path)) issues.push({ kind, message: "could be read as a story overview" });
    }
  }
  return issues.sort((a, b) => FILE_KINDS.indexOf(a.kind) - FILE_KINDS.indexOf(b.kind));
}

/** The overview pattern as a regex; the first {story} captures the key, repeats must match it. */
export function overviewMatcher(layout: Layout): RegExp {
  let first = true;
  const src = layout.overview
    .split(/(\{story\})/)
    .map((part) => {
      if (part !== "{story}") return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (first) {
        first = false;
        return "([^/]+)";
      }
      return "\\1";
    })
    .join("");
  return new RegExp(`^${src}$`);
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
  add(l.logbook);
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
  if (v?.layout && typeof v.layout === "object" && typeof (v.layout as Partial<Layout>).plotlines !== "string") v.layout = upgradeLayout(v.layout);
  if (v?.layout && typeof v.layout === "object" && typeof (v.layout as Partial<Layout>).logbook !== "string") v.layout = addLogbook(v.layout as Omit<Layout, "logbook">);
  if (v?.skaldleaf !== 1 || typeof v.name !== "string" || !isLayout(v.layout)) throw new Error("BadConfig: the vault settings file can't be read");
  return { skaldleaf: 1, name: v.name, layout: v.layout, createdWith: typeof v.createdWith === "string" ? v.createdWith : "" };
}

/**
 * Vaults made before plotlines existed have no pattern for them. Derive one next to the bible,
 * and fall back to a preset path when that would clash with another file. Nothing is written to disk.
 */
function upgradeLayout(layout: Omit<Layout, "plotlines">): Layout {
  const bible = typeof layout.bible === "string" ? layout.bible : PRESETS.byStory.bible;
  const at = bible.lastIndexOf("Bible");
  const derived = at >= 0 ? `${bible.slice(0, at)}Plotlines${bible.slice(at + 5)}` : `${bible.slice(0, bible.lastIndexOf("/") + 1)}{story} Plotlines.md`;
  const candidates = [derived, PRESETS.byStory.plotlines, PRESETS.byType.plotlines];
  // A vault this old has no logbook pattern either; validate against a stand-in until addLogbook picks one.
  const fits = (p: string) => !validateLayout({ logbook: PRESETS.byStory.logbook, ...(layout as Partial<Layout>), plotlines: p } as Layout).some((i) => i.kind === "plotlines");
  return { ...layout, plotlines: candidates.find(fits) ?? derived } as Layout;
}

/** Vaults made before the logbook existed: put it at the root, or in its own folder when a root file would read as a story. */
function addLogbook(layout: Omit<Layout, "logbook">): Layout {
  const candidates = ["Logbook.md", "Logbook/Logbook.md"];
  const fits = (p: string) => !validateLayout({ ...layout, logbook: p } as Layout).some((i) => i.kind === "logbook");
  return { ...layout, logbook: candidates.find(fits) ?? candidates[1] } as Layout;
}
