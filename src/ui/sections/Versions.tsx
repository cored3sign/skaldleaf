import { useState } from "react";
import { parseFountain } from "../../domain/fountain";
import { useVault } from "../../state/VaultContext";
import { readDraft, readVersion, saveDraft, saveVersion, type Project } from "../../storage/project";
import { useToast } from "../Toast";
import { detail } from "./EditBlock";
import { Sheet } from "./Sheet";

export function Versions({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const toast = useToast();
  const [viewing, setViewing] = useState<{ n: number; text: string } | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = [...project.versions].sort((a, b) => b.n - a.n);

  const view = async (n: number) => {
    if (!fs) return;
    try {
      setViewing({ n, text: await readVersion(fs, project.story, n) });
      setError("");
    } catch (e) {
      setError(`Skaldleaf couldn't open v${n}. ${detail(e)}`);
    }
  };

  const restore = async (n: number) => {
    if (!fs || !config) return;
    setBusy(true);
    try {
      const old = await readVersion(fs, project.story, n);
      const current = await readDraft(fs, config.layout, project.story);
      const kept = current?.trim() && current !== old ? await saveVersion(fs, project.story, current, `Before restoring v${n}`) : null;
      await saveDraft(fs, config.layout, project.story, old);
      setConfirming(null);
      setViewing(null);
      setError("");
      await reload();
      toast(kept ? `Restored v${n}. Your previous draft is saved as v${kept.n}.` : `Restored v${n}.`, "check");
    } catch (e) {
      setError(`Skaldleaf couldn't restore v${n}. Your draft hasn't changed. ${detail(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <h2>Versions</h2>
      <p className="sub">Snapshots of the draft, with what changed and why. Save one from the Draft whenever you finish a pass.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {list.length === 0 ? (
        <div className="empty">
          <p>No versions yet. In the Draft, choose Save a version after each pass.</p>
        </div>
      ) : (
        <ol className="vlist">
          {list.map((x) => (
            <li key={x.n} aria-label={`v${x.n}, ${x.date}`}>
              <span className="vchip">v{x.n}</span>
              <span className="vdate">{x.date}</span>
              <span className="note-text">{x.note || "No note"}</span>
              <button type="button" className="btn" aria-label={`View v${x.n}`} onClick={() => void view(x.n)}>
                View
              </button>
              <button type="button" className="btn" aria-label={`Restore v${x.n}`} onClick={() => setConfirming(x.n)}>
                Restore
              </button>
              {confirming === x.n && (
                <div className="vconfirm" role="group" aria-label={`Restore v${x.n}?`}>
                  <p>{`Restore v${x.n}? Your current draft is saved as a new version first, so nothing is lost.`}</p>
                  <div className="edit-actions">
                    <button type="button" className="btn" onClick={() => setConfirming(null)}>
                      Keep current draft
                    </button>
                    <button type="button" className="btn primary" disabled={busy} onClick={() => void restore(x.n)}>
                      Restore
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {viewing && (
        <section className="vview" aria-label={`v${viewing.n}, read only`}>
          <div className="section-head">
            <h3>{`v${viewing.n}, read only`}</h3>
            <button type="button" className="btn" onClick={() => setViewing(null)}>
              Close
            </button>
          </div>
          <div className="pagepreview">
            <Sheet els={parseFountain(viewing.text)} />
          </div>
        </section>
      )}
    </div>
  );
}
