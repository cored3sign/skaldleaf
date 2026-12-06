import { useState, type FormEvent } from "react";
import { useVault } from "../state/VaultContext";
import { addNote, type Project } from "../storage/project";

const detail = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Every note for the project, newest first, with a box for a note about the whole story. */
export function NotesRail({ project, reload, variant = "rail" }: { project: Project; reload: () => Promise<void>; variant?: "rail" | "panel" }) {
  const { fs, config } = useVault();
  const [text, setText] = useState("");
  const [fresh, setFresh] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const note = text.trim();
    if (!fs || !config || !note) return;
    try {
      await addNote(fs, config.layout, project.story, { where: "Whole project", text: note });
      setText("");
      setError("");
      setFresh(note);
      await reload();
    } catch (err) {
      setError(`Skaldleaf couldn't save the note. ${detail(err)}`);
    }
  };

  const panel = variant === "panel";
  const body = (
    <>
      {project.notes.length > 0 ? (
        <ul className={panel ? "notes notes-full" : "notes"} aria-label={panel ? "All project notes" : undefined}>
          {project.notes.map((n, i) => (
            <li key={`${i}-${n.date}-${n.text}`} className={i === 0 && n.text === fresh ? "note fresh" : "note"}>
              <span className="where">{n.where}</span>
              {panel && n.date && <span className="when">{n.date}</span>}
              {n.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub">Notes you pin anywhere in this story collect here.</p>
      )}
      <form className="addnote" onSubmit={(e) => void submit(e)}>
        <label className="sr" htmlFor="new-note">
          New note
        </label>
        <input id="new-note" placeholder="Add a note to the whole project" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit">
          Add
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
  if (panel)
    return (
      <div className="panel">
        <h2>Project notes</h2>
        <p className="sub">Every note for this story, newest first: the ones you add here and the ones pinned from characters, scenes and the library.</p>
        {body}
      </div>
    );
  return (
    <aside className="rail" aria-label="Project notes">
      <h3>
        Project notes <small>{project.notes.length}</small>
      </h3>
      {body}
    </aside>
  );
}
