const MAX = 120;

/**
 * Turns a title into a safe file or folder name, unique among `taken`.
 * Comparison is case-insensitive and Unicode-normalized, because macOS disks are.
 */
export function safeName(title: string, taken: ReadonlySet<string>): string {
  let base = title
    .normalize("NFC")
    .replace(/[/\\:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[\s.-]+|[\s.-]+$/g, "")
    .slice(0, MAX)
    .replace(/[\s.-]+$/, "");
  if (!base) base = "Untitled";
  const used = new Set([...taken].map((t) => t.normalize("NFC").toLowerCase()));
  let name = base;
  for (let i = 2; used.has(name.toLowerCase()); i++) {
    const suffix = ` ${i}`;
    name = base.slice(0, MAX - suffix.length).replace(/[\s.-]+$/, "") + suffix;
  }
  return name;
}
