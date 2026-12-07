import { useEffect, useId, useRef, useState } from "react";
import { useMomentum } from "../../state/MomentumContext";
import { useVault } from "../../state/VaultContext";
import { renderPlotline, saveSection, type Plotline, type Project } from "../../storage/project";
import { Markdown } from "../Markdown";
import { animate, drawStroke, SPRING } from "../motion";
import { detail } from "./EditBlock";

type Draft = { title: string; text: string; beats: string; meta?: Record<string, string> };

export function Plotlines({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const { record } = useMomentum();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.querySelectorAll<SVGLineElement>(".threadroute .base").forEach((l) => drawStroke(l, { duration: 900 }));
    list.current?.querySelectorAll<SVGCircleElement>(".threadroute .stake").forEach((c, i) => {
      c.style.transformBox = "fill-box";
      c.style.transformOrigin = "center";
      animate(c, [{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 420, delay: 200 + (i % 12) * 60, easing: SPRING, fill: "backwards" });
    });
  }, []);

  const save = (index: number | null) => async (d: Draft) => {
    if (!fs || !config) return;
    try {
      const beats = d.beats.split(/\r?\n/).map((b) => b.replace(/^\s*[-*]\s*/, "").trim()).filter(Boolean);
      await saveSection(fs, config.layout, project.story, "plotlines", index, renderPlotline({ title: d.title, text: d.text, beats, meta: d.meta }));
      if (index === null) void record([{ size: "small", story: project.story.title, key: project.story.key, text: `New plotline: ${d.title.trim() || "untitled"}` }]);
      setEditing(null);
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't save the thread. ${detail(e)}`);
      throw e;
    }
  };

  return (
    <div className="panel">
      <h2>Plotlines</h2>
      <p className="sub">Each thread runs through the story on its own route. Its beats are the stakes along the way.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div ref={list}>
        {project.plotlines.map((p, i) =>
          editing === i ? (
            <ThreadForm key={`${p.index}-${p.title}`} initial={{ title: p.title, text: p.text, beats: p.beats.join("\n"), meta: p.meta }} onSave={save(p.index)} onCancel={() => setEditing(null)} />
          ) : (
            <Thread key={`${p.index}-${p.title}`} p={p} onEdit={() => setEditing(i)} />
          ),
        )}
      </div>
      {project.plotlines.length === 0 && editing !== "new" && (
        <div className="empty">
          <p>No threads yet. Most stories have an A story, a B story, and a few smaller runners.</p>
        </div>
      )}
      {editing === "new" ? (
        <ThreadForm initial={{ title: "", text: "", beats: "" }} onSave={save(null)} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn" onClick={() => setEditing("new")}>
          Add thread
        </button>
      )}
    </div>
  );
}

function Thread({ p, onEdit }: { p: Plotline; onEdit: () => void }) {
  const id = useId();
  const n = p.beats.length;
  const x = (i: number) => `${((i + 0.5) / n) * 100}%`;
  return (
    <article className="thread" aria-labelledby={id}>
      <div className="section-head">
        <h3 id={id}>{p.title}</h3>
        <button type="button" className="btn" aria-label={`Edit ${p.title}`} onClick={onEdit}>
          Edit
        </button>
      </div>
      {p.text.trim() && <Markdown text={p.text} className="md thread-text" />}
      {n > 0 ? (
        <>
          <svg className="threadroute" aria-hidden="true">
            <line className="base" x1={x(0)} y1="15" x2={x(n - 1)} y2="15" />
            {p.beats.map((_, i) => (
              <circle key={i} className="stake" cx={x(i)} cy="15" r="6" />
            ))}
          </svg>
          <ol className={n > 6 ? "beats many" : "beats"} style={{ gridTemplateColumns: `repeat(${Math.min(n, 6)}, minmax(0, 1fr))` }}>
            {p.beats.map((b, i) => (
              <li key={`${i}-${b}`}>{b}</li>
            ))}
          </ol>
        </>
      ) : (
        <p className="sub">No beats yet.</p>
      )}
    </article>
  );
}

function ThreadForm({ initial, onSave, onCancel }: { initial: Draft; onSave: (d: Draft) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await onSave(d);
    } catch {
      setBusy(false);
    }
  };
  return (
    <div className="thread tform">
      <label className="lbl" htmlFor={`${id}-t`}>
        Thread name
      </label>
      <input id={`${id}-t`} className="field" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
      <label className="lbl" htmlFor={`${id}-x`}>
        What this thread is about
      </label>
      <textarea id={`${id}-x`} className="mdedit short" rows={3} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} />
      <label className="lbl" htmlFor={`${id}-b`}>
        Beats, one per line
      </label>
      <textarea id={`${id}-b`} className="mdedit" rows={6} value={d.beats} onChange={(e) => setD({ ...d, beats: e.target.value })} />
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn primary" disabled={busy || !d.title.trim()} onClick={() => void submit()}>
          Save thread
        </button>
      </div>
    </div>
  );
}
