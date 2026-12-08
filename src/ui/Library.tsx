import { useCallback, useEffect, useId, useState } from "react";
import { useMomentum } from "../state/MomentumContext";
import { useVault } from "../state/VaultContext";
import { LIBRARY_KINDS, loadLibrary, pullIntoStory, renameLibraryRefs, saveLibraryItem, type LibraryItem, type LibraryKind } from "../storage/library";
import { renderSection, type Row } from "../storage/sections";
import { detail } from "./sections/EditBlock";
import { useToast } from "./Toast";

const HINTS: Record<LibraryKind, string> = {
  Characters: "People you reuse: archetypes, recurring figures, a cast that crosses stories.",
  "Plot devices": "Engines that drive a story: a deadline, a secret record, a wager.",
  Scenes: "Situations you keep returning to, ready to drop into a new story.",
  Dialogue: "Lines worth keeping until the right character says them.",
  "Themes & symbols": "Ideas and images that run through your stories: what they keep asking, and what stands for it.",
};
const LAYERED: ReadonlySet<LibraryKind> = new Set(["Characters", "Scenes"]);

const rowsText = (rows: Row[]) => rows.map((r) => `${r.field}: ${r.value}`).join("\n");
function textRows(text: string): Row[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*]\s*/, "").trim())
    .filter(Boolean)
    .map((l) => {
      const at = l.indexOf(":");
      return at > 0 ? { field: l.slice(0, at).replace(/\*/g, "").trim(), value: l.slice(at + 1).trim() } : { field: l.replace(/\*/g, ""), value: "" };
    });
}
const summary = (i: LibraryItem) => i.text.split(/\r?\n/).find((l) => l.trim())?.trim() || i.page.map((r) => r.value).find(Boolean) || "";

type Editing = { kind: LibraryKind; item: LibraryItem | null };

export function Library() {
  const { fs, config, stories } = useVault();
  const { record } = useMomentum();
  const toast = useToast();
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!fs || !config) return;
    try {
      setItems(await loadLibrary(fs, config.layout, stories));
    } catch (e) {
      setError(`Skaldleaf couldn't read the library. ${detail(e)}`);
    }
  }, [fs, config, stories]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (e: Editing, title: string, text: string, page: Row[], beneath: Row[]) => {
    if (!fs || !config) return;
    try {
      const name = title.trim().replace(/\r?\n/g, " ");
      await saveLibraryItem(fs, config.layout, e.kind, e.item ? e.item.index : null, renderSection({ title: name, meta: e.item?.meta, text, page, beneath }));
      if (!e.item) void record([{ size: "small", story: "Library", text: `New library item: ${name}` }]);
      if (e.item && e.item.title !== name) {
        // Links name the item by title, so a rename carries every linked copy along with it.
        const n = await renameLibraryRefs(fs, config.layout, stories, e.item, name);
        toast(n ? `Renamed to ${name}. ${n} linked ${n === 1 ? "copy follows" : "copies follow"} the new name.` : `Renamed to ${name}.`, "chain");
      }
      setEditing(null);
      setError("");
      await load();
    } catch (err) {
      setError(`Skaldleaf couldn't save to the library. ${detail(err)}`);
    }
  };

  const pull = async (item: LibraryItem, storyKey: string) => {
    const story = stories.find((s) => s.key === storyKey);
    if (!fs || !config || !story) return;
    try {
      await pullIntoStory(fs, config.layout, item, story);
      setError("");
      await load();
      toast(item.kind === "Characters" ? `Pulled ${item.title} into ${story.title}.` : `Copied ${item.title} into ${story.title}.`, "chain");
    } catch (err) {
      setError(`Skaldleaf couldn't pull ${item.title} into ${story.title}. ${detail(err)}`);
    }
  };

  return (
    <div className="wrap">
      <div className="ghead">
        <h1>Library</h1>
        <p>Reusable characters, plot devices, scenes, and lines. A character you pull into a story stays linked: override details there, or detach it as a one-off. Plot devices, scenes and lines arrive as copies to make your own.</p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {items === null ? (
        !error && <p className="sub">Reading the library…</p>
      ) : (
        <div className="libgrid">
          {LIBRARY_KINDS.map((kind) => {
            const list = items.filter((i) => i.kind === kind);
            return (
              <section key={kind} className="libcol">
                <h2>
                  {kind} <small>{list.length}</small>
                </h2>
                {list.length === 0 && <p className="sub libhint">{HINTS[kind]}</p>}
                {list.map((item) =>
                  editing?.item === item ? (
                    <ItemForm key={`${item.index}-${item.title}`} editing={editing} onSave={save} onCancel={() => setEditing(null)} />
                  ) : (
                    <ItemCard key={`${item.index}-${item.title}`} item={item} onEdit={() => setEditing({ kind, item })} onPull={pull} />
                  ),
                )}
                {editing && editing.kind === kind && editing.item === null ? (
                  <ItemForm editing={editing} onSave={save} onCancel={() => setEditing(null)} />
                ) : (
                  <button type="button" className="btn libadd" onClick={() => setEditing({ kind, item: null })}>
                    Add to {kind}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ItemCard({ item, onEdit, onPull }: { item: LibraryItem; onEdit: () => void; onPull: (item: LibraryItem, storyKey: string) => Promise<void> }) {
  const { stories } = useVault();
  const id = useId();
  const [picking, setPicking] = useState(false);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const n = item.usedIn.length;
  const go = async () => {
    if (!target) return;
    setBusy(true);
    await onPull(item, target);
    setBusy(false);
    setPicking(false);
    setTarget("");
  };
  return (
    <article className="lobj" aria-labelledby={id}>
      <b id={id}>{item.title}</b>
      {summary(item) && <p>{summary(item)}</p>}
      <div className="foot">
        <span className="lobj-use">
          <span title={item.usedIn.join(", ") || undefined}>{n === 0 ? "Not used yet" : `Used in ${n} ${n === 1 ? "story" : "stories"}`}</span>
          {item.seenIn.length > 0 && <span title={item.seenIn.join(", ")}>{`Seen in ${item.seenIn.length} ${item.seenIn.length === 1 ? "story" : "stories"}`}</span>}
        </span>
        <span className="lobj-actions">
          <button type="button" className="linkish" aria-label={`Edit ${item.title}`} onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="linkish" aria-expanded={picking} onClick={() => setPicking(!picking)}>
            Pull into a story
          </button>
        </span>
      </div>
      {picking && (
        <div className="pullrow">
          <label className="sr" htmlFor={`${id}-story`}>
            Story
          </label>
          <select id={`${id}-story`} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose a story…</option>
            {stories.map((s) => (
              <option key={s.key} value={s.key}>
                {s.title}
              </option>
            ))}
          </select>
          <button type="button" className="btn" disabled={!target || busy} onClick={() => void go()}>
            Pull
          </button>
        </div>
      )}
    </article>
  );
}

function ItemForm({ editing, onSave, onCancel }: { editing: Editing; onSave: (e: Editing, title: string, text: string, page: Row[], beneath: Row[]) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const item = editing.item;
  const [title, setTitle] = useState(item?.title ?? "");
  const [text, setText] = useState(item?.text ?? "");
  const [page, setPage] = useState(rowsText(item?.page ?? []));
  const [beneath, setBeneath] = useState(rowsText(item?.beneath ?? []));
  const [busy, setBusy] = useState(false);
  const layered = LAYERED.has(editing.kind) || !!item?.page.length || !!item?.beneath.length;
  const submit = async () => {
    setBusy(true);
    await onSave(editing, title, text, textRows(page), textRows(beneath));
    setBusy(false);
  };
  return (
    <form
      className="lobj libform"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) void submit();
      }}
    >
      <label className="lbl" htmlFor={`${id}-t`}>
        Title
      </label>
      <input id={`${id}-t`} className="field" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="lbl" htmlFor={`${id}-d`}>
        Description
      </label>
      <textarea id={`${id}-d`} className="mdedit short" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      {layered && (
        <>
          <label className="lbl" htmlFor={`${id}-p`}>
            On the page
          </label>
          <textarea id={`${id}-p`} className="mdedit short" rows={3} placeholder="Field: value, one per line" value={page} onChange={(e) => setPage(e.target.value)} />
          <label className="lbl" htmlFor={`${id}-b`}>
            Beneath
          </label>
          <textarea id={`${id}-b`} className="mdedit short" rows={3} placeholder="Field: value, one per line" value={beneath} onChange={(e) => setBeneath(e.target.value)} />
        </>
      )}
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={busy || !title.trim()}>
          Save to library
        </button>
      </div>
    </form>
  );
}
