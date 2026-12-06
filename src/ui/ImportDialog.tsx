import { useEffect, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { FORMAT_LABELS, FORMATS, FORMS, type Format } from "../domain/pipeline";
import { useVault } from "../state/VaultContext";
import type { ImportReader } from "../storage/fs";
import { guessFormat, IMPORT_EXTS, importFiles, readTags } from "../storage/importFiles";

interface Row {
  path: string;
  name: string;
  title: string;
  format: Format;
  form: string;
  contents?: string;
  problem?: string;
}

const reason = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e);
  return text.includes(": ") ? text.slice(text.indexOf(": ") + 2) : text;
};

export function ImportDialog({ reader, onClose }: { reader: ImportReader; onClose: () => void }) {
  const { fs, config, refresh } = useVault();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const chooseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    chooseRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const choose = async () => {
    const picked = await open({ multiple: true, directory: false, title: "Import files", filters: [{ name: "Stories", extensions: IMPORT_EXTS }] });
    const paths = (Array.isArray(picked) ? picked : picked ? [picked] : []).filter((p) => !rows.some((r) => r.path === p));
    const added = await Promise.all(
      paths.map(async (path): Promise<Row> => {
        const name = path.split(/[\\/]/).pop() || path;
        const title = name.replace(/\.[^.]+$/, "");
        try {
          const file = await reader.read(path);
          const format = guessFormat(file.name, readTags(file.contents));
          return { path, name: file.name, title, format, form: FORMS[format][0], contents: file.contents };
        } catch (e) {
          return { path, name, title, format: "film", form: FORMS.film[0], problem: reason(e) };
        }
      }),
    );
    setRows((r) => [...r, ...added]);
  };

  const update = (path: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.path === path ? { ...r, ...patch } : r)));
  const ready = rows.filter((r) => !r.problem && r.title.trim());

  const run = async () => {
    if (!fs || !config || !ready.length) return;
    setBusy(true);
    // Reuse what was read when the files were picked.
    const cached: ImportReader = {
      read: async (p) => {
        const row = rows.find((r) => r.path === p);
        return row?.contents !== undefined ? { name: row.name, contents: row.contents } : reader.read(p);
      },
    };
    try {
      await importFiles(fs, config.layout, cached, ready.map(({ path, title, format, form }) => ({ path, title, format, form })));
      await refresh();
      onClose();
    } catch (e) {
      await refresh();
      setError(`Skaldleaf couldn't import every file. ${reason(e)}`);
      setBusy(false);
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="import-heading">
        <h2 id="import-heading">Import files</h2>
        <button type="button" className="btn" ref={chooseRef} onClick={() => void choose()}>
          Choose files…
        </button>
        {rows.length > 0 && (
          <ul className="import-rows">
            {rows.map((r) =>
              r.problem ? (
                <li key={r.path} className="import-problem">{`${r.name}: ${r.problem}`}</li>
              ) : (
                <li key={r.path}>
                  <span className="import-file">{r.name}</span>
                  <input aria-label={`Title for ${r.name}`} value={r.title} onChange={(e) => update(r.path, { title: e.target.value })} />
                  <select aria-label={`Format for ${r.name}`} value={r.format} onChange={(e) => update(r.path, { format: e.target.value as Format, form: FORMS[e.target.value as Format][0] })}>
                    {FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {FORMAT_LABELS[f]}
                      </option>
                    ))}
                  </select>
                  <select aria-label={`Form for ${r.name}`} value={r.form} onChange={(e) => update(r.path, { form: e.target.value })}>
                    {FORMS[r.format].map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                  <button type="button" className="btn quiet" aria-label={`Remove ${r.name}`} onClick={() => setRows((rs) => rs.filter((x) => x.path !== r.path))}>
                    Remove
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
        <p className="hint">Originals are only read. Each file becomes a new story in this vault.</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn quiet" onClick={onClose}>
            Cancel
          </button>
          {ready.length > 0 && (
            <button type="button" className="btn primary" disabled={busy} onClick={() => void run()}>
              {`Import ${ready.length} ${ready.length === 1 ? "file" : "files"}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
