import { useEffect, useRef, useState, type FormEvent } from "react";
import { FORMAT_LABELS, FORMATS, FORMS, type Format } from "../domain/pipeline";
import { useVault } from "../state/VaultContext";
import { createStory } from "../storage/stories";

export function NewStoryDialog({ onClose, onCreated }: { onClose: () => void; onCreated?: (key: string) => void }) {
  const { fs, config, refresh } = useVault();
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<Format>("film");
  const [form, setForm] = useState<string>(FORMS.film[0]);
  const [logline, setLogline] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pickFormat = (f: Format) => {
    setFormat(f);
    setForm(FORMS[f][0]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fs || !config || !title.trim()) return;
    setBusy(true);
    try {
      const story = await createStory(fs, config.layout, { title, format, form, logline: logline.trim() });
      await refresh();
      onCreated?.(story.key);
      onClose();
    } catch (err) {
      setError(`Skaldleaf couldn't start the story. ${err instanceof Error ? err.message : String(err)}`);
      setBusy(false);
    }
  };

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="new-story-heading" onSubmit={(e) => void submit(e)}>
        <h2 id="new-story-heading">Start a story</h2>
        <div className="field">
          <label htmlFor="story-title">Title</label>
          <input id="story-title" ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <fieldset className="field layout-choice">
          <legend>Format</legend>
          {FORMATS.map((f) => (
            <label key={f} className="radio">
              <input type="radio" name="format" checked={format === f} onChange={() => pickFormat(f)} />
              {FORMAT_LABELS[f]}
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="story-form">Form</label>
          <select id="story-form" value={form} onChange={(e) => setForm(e.target.value)}>
            {FORMS[format].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="story-logline">Logline</label>
          <textarea id="story-logline" rows={3} value={logline} placeholder="Optional. One or two sentences: who wants what, and what stands in the way." onChange={(e) => setLogline(e.target.value)} />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!title.trim() || busy}>
            Start story
          </button>
        </div>
      </form>
    </div>
  );
}
