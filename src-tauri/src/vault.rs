//! All disk access for Skaldleaf. Every path from the UI is vault-relative and is
//! resolved here; nothing outside the open vault can be read or written, and files the
//! user picks for import are only ever read.

use std::fmt;
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};

pub const MARKER: &str = ".skaldleaf/vault.json";
const IMPORT_EXTS: [&str; 4] = ["md", "markdown", "fountain", "txt"];
const IMPORT_MAX_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Debug)]
pub enum VaultError {
    NotEmpty,
    NotAVault,
    NotFound,
    OutsideVault,
    Exists,
    Unsupported,
    TooLarge,
    InsideVault,
    NotAbsolute,
    Io(String),
}

impl fmt::Display for VaultError {
    // The UI matches on the code before the colon.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            VaultError::NotEmpty => write!(f, "NotEmpty: the folder is not empty"),
            VaultError::NotAVault => write!(f, "NotAVault: the folder is not a Skaldleaf vault"),
            VaultError::NotFound => write!(f, "NotFound: the folder or file does not exist"),
            VaultError::OutsideVault => write!(f, "OutsideVault: the path is outside the vault"),
            VaultError::Exists => write!(f, "Exists: the file already exists"),
            VaultError::Unsupported => write!(f, "Unsupported: only Markdown, Fountain, and text files can be imported"),
            VaultError::TooLarge => write!(f, "TooLarge: files over 2 MB can't be imported"),
            VaultError::InsideVault => write!(f, "InsideVault: the location is inside another vault"),
            VaultError::NotAbsolute => write!(f, "NotAbsolute: the path must be a full path"),
            VaultError::Io(m) => write!(f, "Io: {m}"),
        }
    }
}

impl From<std::io::Error> for VaultError {
    fn from(e: std::io::Error) -> Self {
        if e.kind() == std::io::ErrorKind::NotFound { VaultError::NotFound } else { VaultError::Io(e.to_string()) }
    }
}

/// Turns a path from the UI into a full path. `~` means the home folder; relative
/// paths and `..` are refused, so nothing depends on the process's working folder.
pub fn absolute(dir: &str) -> Result<PathBuf, VaultError> {
    let path = match dir.strip_prefix('~') {
        Some(rest) if rest.is_empty() || rest.starts_with('/') => {
            let home = std::env::var_os("HOME").ok_or(VaultError::NotAbsolute)?;
            PathBuf::from(home).join(rest.trim_start_matches('/'))
        }
        _ => PathBuf::from(dir),
    };
    if !path.is_absolute() || path.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err(VaultError::NotAbsolute);
    }
    Ok(path)
}

/// The real location of a path that may not exist yet: the deepest existing part is
/// canonicalized (following symlinks) and the rest re-appended.
fn real_path(path: &Path) -> Result<PathBuf, VaultError> {
    let mut existing = path;
    let mut rest: Vec<&std::ffi::OsStr> = Vec::new();
    while !existing.exists() {
        match (existing.file_name(), existing.parent()) {
            (Some(name), Some(parent)) => {
                rest.push(name);
                existing = parent;
            }
            _ => return Err(VaultError::NotAbsolute),
        }
    }
    let mut out = existing.canonicalize()?;
    for name in rest.into_iter().rev() {
        out.push(name);
    }
    Ok(out)
}

/// Creates a new vault folder. The folder may already exist only if it is empty
/// (a lone `.DS_Store` is allowed), and it may never sit inside another Obsidian or
/// Skaldleaf vault. Returns the canonical path.
pub fn create_vault(dir: &Path) -> Result<PathBuf, VaultError> {
    if real_path(dir)?.ancestors().any(|a| a.join(".obsidian").is_dir() || a.join(".skaldleaf").is_dir()) {
        return Err(VaultError::InsideVault);
    }
    if dir.exists() {
        if !dir.is_dir() {
            return Err(VaultError::NotEmpty);
        }
        for entry in fs::read_dir(dir)? {
            if entry?.file_name() != ".DS_Store" {
                return Err(VaultError::NotEmpty);
            }
        }
    } else {
        fs::create_dir_all(dir)?;
    }
    Ok(dir.canonicalize()?)
}

/// Opens an existing vault: the folder must contain `.skaldleaf/vault.json`.
pub fn open_vault(dir: &Path) -> Result<PathBuf, VaultError> {
    let root = dir.canonicalize()?;
    if !root.join(MARKER).is_file() {
        return Err(VaultError::NotAVault);
    }
    Ok(root)
}

/// Resolves a vault-relative path. `root` must be canonical. Rejects absolute paths,
/// `..`, and anything that leaves the vault through a symlink.
pub fn resolve(root: &Path, rel: &str) -> Result<PathBuf, VaultError> {
    let rel_path = Path::new(rel);
    if rel_path.components().any(|c| !matches!(c, Component::Normal(_) | Component::CurDir)) {
        return Err(VaultError::OutsideVault);
    }
    let joined = root.join(rel_path);
    // Canonicalize the deepest part that exists, then re-append the rest.
    let mut existing = joined.as_path();
    let mut rest: Vec<&std::ffi::OsStr> = Vec::new();
    while !existing.exists() {
        match (existing.file_name(), existing.parent()) {
            (Some(name), Some(parent)) => {
                rest.push(name);
                existing = parent;
            }
            _ => return Err(VaultError::OutsideVault),
        }
    }
    let mut out = existing.canonicalize()?;
    if !out.starts_with(root) {
        return Err(VaultError::OutsideVault);
    }
    for name in rest.into_iter().rev() {
        out.push(name);
    }
    Ok(out)
}

/// Only the marker and draft versions may be written inside `.skaldleaf/` (any spelling of it).
pub fn writable(rel: &str) -> Result<(), VaultError> {
    let parts: Vec<String> = Path::new(rel)
        .components()
        .filter_map(|c| match c {
            Component::Normal(n) => Some(n.to_string_lossy().into_owned()),
            _ => None,
        })
        .collect();
    // Draft versions live in `.skaldleaf/versions/<story>/…`; nothing else in the folder is writable but the marker.
    let is_version = parts.len() >= 3 && parts[1].eq_ignore_ascii_case("versions");
    if parts.first().is_some_and(|f| f.eq_ignore_ascii_case(".skaldleaf")) && parts.join("/") != MARKER && !is_version {
        return Err(VaultError::OutsideVault);
    }
    Ok(())
}

/// Writes through a hidden temp file in the same folder, then renames it into place,
/// so a crash never leaves a half-written note.
pub fn atomic_write(path: &Path, contents: &str, create_new: bool) -> Result<(), VaultError> {
    let dir = path.parent().ok_or(VaultError::OutsideVault)?;
    fs::create_dir_all(dir)?;
    if create_new && path.exists() {
        return Err(VaultError::Exists);
    }
    let name = path.file_name().ok_or(VaultError::OutsideVault)?.to_string_lossy();
    let nanos = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let tmp = dir.join(format!(".{name}.{}-{nanos}.tmp", std::process::id()));
    let result = (|| {
        let mut f = fs::OpenOptions::new().write(true).create_new(true).open(&tmp)?;
        f.write_all(contents.as_bytes())?;
        f.sync_all()?;
        fs::rename(&tmp, path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    Ok(result?)
}

/// Lists files under `dir` (vault-relative), skipping hidden entries and symlinks.
/// An empty `exts` lists every file. Returns sorted vault-relative POSIX paths.
pub fn list_files(root: &Path, dir: &str, exts: &[&str]) -> Result<Vec<String>, VaultError> {
    let start = resolve(root, dir)?;
    let mut out = Vec::new();
    if start.is_dir() {
        walk(root, &start, exts, &mut out)?;
    }
    out.sort();
    Ok(out)
}

fn walk(root: &Path, dir: &Path, exts: &[&str], out: &mut Vec<String>) -> Result<(), VaultError> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let name = entry.file_name();
        if name.to_string_lossy().starts_with('.') {
            continue;
        }
        let kind = entry.file_type()?;
        let path = entry.path();
        if kind.is_dir() {
            walk(root, &path, exts, out)?;
        } else if kind.is_file() && has_ext(&path, exts) {
            let rel = path.strip_prefix(root).map_err(|_| VaultError::OutsideVault)?;
            out.push(rel.components().map(|c| c.as_os_str().to_string_lossy()).collect::<Vec<_>>().join("/"));
        }
    }
    Ok(())
}

fn has_ext(path: &Path, exts: &[&str]) -> bool {
    exts.is_empty()
        || path.extension().map(|e| e.to_string_lossy().to_lowercase()).is_some_and(|e| exts.iter().any(|x| x.eq_ignore_ascii_case(&e)))
}

/// Reads a file the user picked for import. Never writes. Returns (file name, contents).
pub fn read_import(path: &Path) -> Result<(String, String), VaultError> {
    if !has_ext(path, &IMPORT_EXTS) {
        return Err(VaultError::Unsupported);
    }
    let meta = fs::metadata(path)?;
    if !meta.is_file() {
        return Err(VaultError::Unsupported);
    }
    if meta.len() > IMPORT_MAX_BYTES {
        return Err(VaultError::TooLarge);
    }
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    Ok((name, fs::read_to_string(path)?))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn marker(dir: &Path) {
        fs::create_dir_all(dir.join(".skaldleaf")).unwrap();
        fs::write(dir.join(".skaldleaf/vault.json"), "{}").unwrap();
    }

    #[test]
    fn create_vault_refuses_non_empty_folder() {
        let t = tempfile::tempdir().unwrap();
        let busy = t.path().join("busy");
        fs::create_dir(&busy).unwrap();
        fs::write(busy.join("note.md"), "mine").unwrap();
        assert!(matches!(create_vault(&busy), Err(VaultError::NotEmpty)));
        let names: Vec<_> = fs::read_dir(&busy).unwrap().map(|e| e.unwrap().file_name()).collect();
        assert_eq!(names, vec![std::ffi::OsString::from("note.md")]);
        assert_eq!(fs::read_to_string(busy.join("note.md")).unwrap(), "mine");

        let mac = t.path().join("mac");
        fs::create_dir(&mac).unwrap();
        fs::write(mac.join(".DS_Store"), "").unwrap();
        assert!(create_vault(&mac).is_ok());
        assert!(create_vault(&t.path().join("brand-new")).is_ok());
    }

    #[test]
    fn open_vault_requires_marker() {
        let t = tempfile::tempdir().unwrap();
        assert!(matches!(open_vault(t.path()), Err(VaultError::NotAVault)));
        marker(t.path());
        assert_eq!(open_vault(t.path()).unwrap(), t.path().canonicalize().unwrap());
    }

    #[test]
    fn resolve_rejects_parent_absolute_and_symlink_escape() {
        let t = tempfile::tempdir().unwrap();
        let root = t.path().join("vault");
        let outside = t.path().join("outside");
        fs::create_dir_all(&root).unwrap();
        fs::create_dir_all(&outside).unwrap();
        let root = root.canonicalize().unwrap();
        std::os::unix::fs::symlink(&outside, root.join("link")).unwrap();
        for bad in ["../x.md", "a/../../x.md", "/etc/hosts", "link/x.md"] {
            assert!(matches!(resolve(&root, bad), Err(VaultError::OutsideVault)), "{bad}");
        }
        assert_eq!(resolve(&root, "Stories/A/A.md").unwrap(), root.join("Stories/A/A.md"));
    }

    #[test]
    fn atomic_write_creates_parents_and_replaces() {
        let t = tempfile::tempdir().unwrap();
        let p = t.path().join("Stories/A/A.md");
        atomic_write(&p, "one", false).unwrap();
        atomic_write(&p, "two", false).unwrap();
        assert_eq!(fs::read_to_string(&p).unwrap(), "two");
        let leftovers: Vec<_> = fs::read_dir(p.parent().unwrap())
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .filter(|n| n.ends_with(".tmp"))
            .collect();
        assert!(leftovers.is_empty(), "{leftovers:?}");
    }

    #[test]
    fn atomic_write_create_new_fails_if_exists() {
        let t = tempfile::tempdir().unwrap();
        let p = t.path().join("a.md");
        atomic_write(&p, "first", true).unwrap();
        assert!(matches!(atomic_write(&p, "second", true), Err(VaultError::Exists)));
        assert_eq!(fs::read_to_string(&p).unwrap(), "first");
    }

    #[test]
    fn list_files_skips_dot_dirs_and_filters_ext() {
        let t = tempfile::tempdir().unwrap();
        let root = t.path().canonicalize().unwrap();
        for f in [".skaldleaf/x.md", ".obsidian/y.md", "Stories/A/A.md", "Stories/A/a.png", "Top.md"] {
            let p = root.join(f);
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, "").unwrap();
        }
        assert_eq!(list_files(&root, "", &["md"]).unwrap(), vec!["Stories/A/A.md", "Top.md"]);
        assert_eq!(list_files(&root, "Stories", &[]).unwrap(), vec!["Stories/A/A.md", "Stories/A/a.png"]);
    }

    #[test]
    fn read_import_limits_type_and_size() {
        let t = tempfile::tempdir().unwrap();
        let png = t.path().join("a.png");
        fs::write(&png, "x").unwrap();
        assert!(matches!(read_import(&png), Err(VaultError::Unsupported)));
        let big = t.path().join("big.md");
        fs::write(&big, "x".repeat(3 * 1024 * 1024)).unwrap();
        assert!(matches!(read_import(&big), Err(VaultError::TooLarge)));
        let ok = t.path().join("Tin Crown.fountain");
        fs::write(&ok, "INT. CARNIVAL - NIGHT\n").unwrap();
        assert_eq!(read_import(&ok).unwrap(), ("Tin Crown.fountain".to_string(), "INT. CARNIVAL - NIGHT\n".to_string()));
    }

    #[test]
    fn create_vault_refuses_inside_another_vault() {
        let t = tempfile::tempdir().unwrap();
        let notes = t.path().join("notes");
        fs::create_dir_all(notes.join(".obsidian")).unwrap();
        fs::write(notes.join("idea.md"), "mine").unwrap();
        for target in [notes.join("My Stories"), notes.join("Projects/My Stories"), notes.clone()] {
            assert!(matches!(create_vault(&target), Err(VaultError::InsideVault)), "{target:?}");
        }
        let mut names: Vec<_> = fs::read_dir(&notes).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().into_owned()).collect();
        names.sort();
        assert_eq!(names, vec![".obsidian", "idea.md"]);

        let other = t.path().join("other");
        marker(&other);
        assert!(matches!(create_vault(&other.join("New")), Err(VaultError::InsideVault)));
        assert!(!other.join("New").exists());

        assert!(create_vault(&t.path().join("elsewhere/My Stories")).is_ok());
    }

    #[test]
    fn create_vault_refuses_through_a_symlink_into_a_vault() {
        let t = tempfile::tempdir().unwrap();
        let notes = t.path().join("notes");
        fs::create_dir_all(notes.join(".obsidian")).unwrap();
        std::os::unix::fs::symlink(&notes, t.path().join("shortcut")).unwrap();
        assert!(matches!(create_vault(&t.path().join("shortcut/My Stories")), Err(VaultError::InsideVault)));
        assert!(!notes.join("My Stories").exists());
    }

    #[test]
    fn absolute_requires_full_paths() {
        for bad in ["Stories", "./x", "", "/a/../b"] {
            assert!(matches!(absolute(bad), Err(VaultError::NotAbsolute)), "{bad}");
        }
        assert_eq!(absolute("/tmp/x").unwrap(), PathBuf::from("/tmp/x"));
        let home = std::env::var("HOME").unwrap();
        assert_eq!(absolute("~/Stories").unwrap(), Path::new(&home).join("Stories"));
    }

    #[test]
    fn writable_blocks_the_skaldleaf_folder_except_the_marker() {
        assert!(writable(MARKER).is_ok());
        assert!(writable(".obsidian/app.json").is_ok());
        assert!(writable("Stories/A/A.md").is_ok());
        for bad in [".skaldleaf/other.json", ".SKALDLEAF/vault.json", "./.skaldleaf/x.md", ".skaldleaf/versions.json", ".skaldleaf/versionsx/a.md"] {
            assert!(matches!(writable(bad), Err(VaultError::OutsideVault)), "{bad}");
        }
    }

    #[test]
    fn writable_allows_versions_only() {
        for ok in [".skaldleaf/versions/Tin Crown/v1.fountain", ".skaldleaf/versions/Tin Crown/versions.json", ".Skaldleaf/Versions/a/v2.fountain"] {
            assert!(writable(ok).is_ok(), "{ok}");
        }
        assert!(matches!(writable(".skaldleaf/versions"), Err(VaultError::OutsideVault)));
    }
}
