import { invoke } from "@tauri-apps/api/core";

/** All vault access goes through this. Paths are vault-relative, POSIX style. */
export interface VaultFs {
  list(dir: string, exts: string[]): Promise<string[]>;
  read(rel: string): Promise<string>;
  write(rel: string, contents: string, opts?: { createNew?: boolean }): Promise<void>;
  exists(rel: string): Promise<boolean>;
}

/** Backed by Skaldleaf's scoped Rust commands (src-tauri/src/lib.rs). */
export class TauriFs implements VaultFs {
  list(dir: string, exts: string[]) {
    return invoke<string[]>("vault_list", { dir, exts });
  }
  read(rel: string) {
    return invoke<string>("vault_read", { rel });
  }
  write(rel: string, contents: string, opts?: { createNew?: boolean }) {
    return invoke<void>("vault_write", { rel, contents, createNew: !!opts?.createNew });
  }
  exists(rel: string) {
    return invoke<boolean>("vault_exists", { rel });
  }
}

/** In-memory vault for tests. Mirrors the Rust module's path rules and errors. */
export class MemoryFs implements VaultFs {
  files: Record<string, string>;
  /** Every path written, in order. */
  writes: string[] = [];

  constructor(files: Record<string, string>) {
    this.files = { ...files };
  }

  private check(rel: string) {
    if (rel.startsWith("/") || rel.split("/").includes("..")) throw new Error("OutsideVault: the path is outside the vault");
  }

  async list(dir: string, exts: string[]) {
    this.check(dir);
    const prefix = dir ? dir.replace(/\/?$/, "/") : "";
    return Object.keys(this.files)
      .filter((p) => p.startsWith(prefix))
      .filter((p) => !p.split("/").some((seg) => seg.startsWith(".")))
      .filter((p) => !exts.length || exts.some((e) => p.toLowerCase().endsWith(`.${e.toLowerCase()}`)))
      .sort();
  }

  async read(rel: string) {
    this.check(rel);
    if (!(rel in this.files)) throw new Error("NotFound: the folder or file does not exist");
    return this.files[rel];
  }

  async write(rel: string, contents: string, opts?: { createNew?: boolean }) {
    this.check(rel);
    if (opts?.createNew && rel in this.files) throw new Error("Exists: the file already exists");
    this.files[rel] = contents;
    this.writes.push(rel);
  }

  async exists(rel: string) {
    this.check(rel);
    return rel in this.files || Object.keys(this.files).some((p) => p.startsWith(`${rel.replace(/\/$/, "")}/`));
  }
}

/** Reads a file the person picked for import. Originals are only ever read. */
export interface ImportReader {
  read(path: string): Promise<{ name: string; contents: string }>;
}

export class TauriImportReader implements ImportReader {
  read(path: string) {
    return invoke<{ name: string; contents: string }>("import_read", { path });
  }
}
