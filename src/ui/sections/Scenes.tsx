import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { useMomentum } from "../../state/MomentumContext";
import { useVault } from "../../state/VaultContext";
import { moveItem, renderScene, saveSection, type Project, type SceneCard, type SceneInput } from "../../storage/project";
import { FORMAT_TINTS } from "../formats";
import { detail } from "./EditBlock";

const EMPTY: SceneInput = { title: "", slug: "", act: "", what: "", detail: "", beneath: "" };

export function Scenes({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const { record } = useMomentum();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState("");
  const scenes = project.scenes;
  const grouped = scenes.some((s) => s.act);

  const run = async (what: string, job: () => Promise<void>) => {
    try {
      await job();
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't ${what}. ${detail(e)}`);
      throw e;
    }
  };
  const save = (index: number | null) => (next: SceneInput) =>
    run("save the scene", async () => {
      if (!fs || !config) return;
      await saveSection(fs, config.layout, project.story, "scenes", index, renderScene(next));
      if (index === null) void record([{ size: "small", story: project.story.title, key: project.story.key, text: `New scene card: ${next.title.trim() || "untitled"}` }]);
      setEditing(null);
    });
  const move = (from: number, to: number) =>
    void run("move the scene", async () => {
      if (fs && config) await moveItem(fs, config.layout, project.story, "scenes", from, to);
    }).catch(() => {});

  const items: ReactNode[] = [];
  scenes.forEach((s, i) => {
    if (grouped && s.act && s.act !== scenes[i - 1]?.act)
      items.push(
        <li key={`group-${s.index}`} className="act-li">
          <h3 className="act-head">{/^\d+$/.test(s.act) ? `Act ${s.act}` : s.act}</h3>
        </li>,
      );
    items.push(
      <li key={`${s.index}-${s.title}`}>
        {editing === i ? (
          <SceneForm initial={s} onSave={save(s.index)} onCancel={() => setEditing(null)} />
        ) : (
          <Card scene={s} n={i + 1} first={i === 0} last={i === scenes.length - 1} onUp={() => move(i, i - 1)} onDown={() => move(i, i + 1)} onEdit={() => setEditing(i)} />
        )}
      </li>,
    );
  });

  return (
    <div className="panel" style={{ "--tint": FORMAT_TINTS[project.story.format].tint } as CSSProperties}>
      <h2>Scenes</h2>
      <p className="sub">Each card is a scene: what happens on the page, and what lies beneath it.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {scenes.length > 0 ? <ol className="cards">{items}</ol> : <div className="empty"><p>No scene cards yet. Add the first scene, or the one you can see most clearly.</p></div>}
      {editing === "new" ? (
        <SceneForm initial={EMPTY} onSave={save(null)} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn add-scene" onClick={() => setEditing("new")}>
          Add scene
        </button>
      )}
    </div>
  );
}

function Card({ scene: s, n, first, last, onUp, onDown, onEdit }: { scene: SceneCard; n: number; first: boolean; last: boolean; onUp: () => void; onDown: () => void; onEdit: () => void }) {
  const id = useId();
  const v = (x: string) => (x ? <span className="v">{x}</span> : <span className="v blank">Not written yet</span>);
  return (
    <article className="scard" aria-labelledby={id}>
      <header>
        <span>{s.slug ? `${n} · ${s.slug}` : `Scene ${n}`}</span>
        <span className="tools">
          <button type="button" aria-label={`Move ${s.title} up`} disabled={first} onClick={onUp}>
            ↑
          </button>
          <button type="button" aria-label={`Move ${s.title} down`} disabled={last} onClick={onDown}>
            ↓
          </button>
          <button type="button" aria-label={`Edit ${s.title}`} onClick={onEdit}>
            Edit
          </button>
        </span>
      </header>
      <div className="b">
        <h4 id={id} className="stitle">
          {s.title}
        </h4>
        <div className="frow">
          <span className="k">What happens</span>
          {v(s.what)}
        </div>
        <div className="frow beneathrow">
          <span className="k">Beneath</span>
          {v(s.beneath)}
        </div>
        <div className="frow">
          <span className="k">Background detail</span>
          {v(s.detail)}
        </div>
      </div>
    </article>
  );
}

function SceneForm({ initial, onSave, onCancel }: { initial: SceneInput; onSave: (next: SceneInput) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [s, setS] = useState<SceneInput>(initial);
  const [busy, setBusy] = useState(false);
  const field = (key: "title" | "slug" | "act" | "what" | "beneath" | "detail", label: string, area = false, hint?: string) => (
    <div className="ffield">
      <label className="lbl" htmlFor={`${id}-${key}`}>
        {label}
      </label>
      {area ? (
        <textarea id={`${id}-${key}`} className="mdedit short" rows={3} value={s[key] ?? ""} placeholder={hint} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
      ) : (
        <input id={`${id}-${key}`} className="field" value={s[key] ?? ""} placeholder={hint} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
      )}
    </div>
  );
  const submit = async () => {
    setBusy(true);
    try {
      await onSave(s);
    } catch {
      setBusy(false);
    }
  };
  return (
    <div className="scard sform">
      <div className="b">
        {field("title", "Scene title")}
        <div className="frow2">
          {field("slug", "Scene heading", false, "INT. HARBOR OFFICE - NIGHT")}
          {field("act", "Act", false, "1")}
        </div>
        {field("what", "What happens", true)}
        {field("beneath", "Beneath", true, "What's really going on, never said aloud")}
        {field("detail", "Background detail", true)}
        <div className="edit-actions">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn primary" disabled={busy || !s.title.trim()} onClick={() => void submit()}>
            Save scene
          </button>
        </div>
      </div>
    </div>
  );
}
