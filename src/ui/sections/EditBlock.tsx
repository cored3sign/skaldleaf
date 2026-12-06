import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export const detail = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A Markdown text box with Save and Cancel. Keeps the text and explains when a save fails. */
export function EditBlock({ label, initial, onSave, onCancel, rows = 8, hint, children }: { label: string; initial: string; onSave: (text: string) => Promise<void>; onCancel: () => void; rows?: number; hint?: string; children?: ReactNode }) {
  const id = useId();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), []);

  const save = async () => {
    setBusy(true);
    try {
      await onSave(text);
    } catch (e) {
      setError(`Skaldleaf couldn't save ${label.toLowerCase()}. ${detail(e)}`);
      setBusy(false);
    }
  };

  return (
    <div className="editblock">
      {children}
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      {hint && <p className="sub">{hint}</p>}
      <textarea id={id} ref={box} className="mdedit" rows={rows} value={text} onChange={(e) => setText(e.target.value)} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn primary" disabled={busy} onClick={() => void save()}>
          Save
        </button>
      </div>
    </div>
  );
}
