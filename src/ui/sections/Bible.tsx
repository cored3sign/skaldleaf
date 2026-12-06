import { useState } from "react";
import { useVault } from "../../state/VaultContext";
import { saveSection, type Project } from "../../storage/project";
import { Markdown } from "../Markdown";
import { EditBlock } from "./EditBlock";

const STARTERS: [string, string][] = [
  ["Theme", "The question the story asks, and how the ending answers it."],
  ["World", "How this world works: its rules, costs and limits."],
  ["Backstory", "What happened before page one that still shapes it."],
  ["History of choices", "Decisions you've made about the story, and why. Future you will want to know."],
];

type Editing = { index: number | null; title: string; custom?: boolean };

export function Bible({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const have = new Set(project.bible.map((b) => b.title.toLowerCase()));

  const save = (index: number | null, title: string) => async (body: string) => {
    if (!fs || !config) return;
    const name = title.trim().replace(/\r?\n/g, " ") || "Untitled";
    await saveSection(fs, config.layout, project.story, "bible", index, `## ${name}\n\n${body.trim()}\n`);
    await reload();
    setEditing(null);
    setCustomTitle("");
  };

  const editor = (e: Editing, initial = "") => {
    const hint = STARTERS.find(([t]) => t === e.title)?.[1];
    return (
      <EditBlock label={e.custom ? "Section text" : e.title} initial={initial} hint={hint} onSave={save(e.index, e.custom ? customTitle : e.title)} onCancel={() => setEditing(null)}>
        {e.custom && (
          <>
            <label className="lbl" htmlFor="bible-title">
              Section title
            </label>
            <input id="bible-title" className="field" value={customTitle} onChange={(ev) => setCustomTitle(ev.target.value)} />
          </>
        )}
      </EditBlock>
    );
  };

  return (
    <div className="panel">
      <h2>Story bible</h2>
      <p className="sub">The story beneath the story: theme, world rules, backstory, and the history of your choices.</p>
      {project.bible.map((b) => (
        <section key={`${b.index}-${b.title}`} className="bible-section">
          <div className="section-head">
            <h3>{b.title}</h3>
            {editing?.index !== b.index && (
              <button type="button" className="btn" aria-label={`Edit ${b.title}`} onClick={() => setEditing({ index: b.index, title: b.title })}>
                Edit
              </button>
            )}
          </div>
          {editing?.index === b.index ? editor(editing, b.body) : b.body.trim() ? <Markdown text={b.body} /> : <p className="sub">Nothing here yet.</p>}
        </section>
      ))}
      {editing && editing.index === null ? (
        <section className="bible-section">{editor(editing)}</section>
      ) : (
        <div className="starters">
          {STARTERS.filter(([t]) => !have.has(t.toLowerCase())).map(([t]) => (
            <button key={t} type="button" className="btn" onClick={() => setEditing({ index: null, title: t })}>
              Add {t}
            </button>
          ))}
          <button type="button" className="btn" onClick={() => setEditing({ index: null, title: "", custom: true })}>
            Add a section
          </button>
        </div>
      )}
    </div>
  );
}
