import { useEffect, useState } from "react";
import { factsOf } from "../../domain/facts";
import { FORMAT_LABELS } from "../../domain/pipeline";
import { readiness } from "../../domain/readiness";
import type { PromiseRating, Story } from "../../domain/types";
import { useVault } from "../../state/VaultContext";
import { saveOverviewSection, type Project } from "../../storage/project";
import { setLogline, setPromise } from "../../storage/stories";
import { FlagIcon } from "../Icons";
import { Markdown } from "../Markdown";
import { SecondOpinion } from "../SecondOpinion";
import { detail, EditBlock } from "./EditBlock";

export function Overview({ story, project, reload }: { story: Story; project: Project; reload: () => Promise<void> }) {
  const { fs } = useVault();
  const [editing, setEditing] = useState<"synopsis" | "landmarks" | null>(null);
  const sub = [`${story.form} · ${FORMAT_LABELS[story.format]}`, story.genre, story.tone, story.comps && `Comparable: ${story.comps}`].filter(Boolean).join(" · ");

  const save = (title: "Synopsis" | "Landmarks") => async (text: string) => {
    if (!fs) return;
    // Plain lines become a list; text that already has list items is kept as written, lead sentence and markers included.
    const lines = text.split(/\r?\n/);
    const listed = lines.some((l) => /^\s*(?:[-*+]|\d+[.)])\s+/.test(l));
    const content = title === "Landmarks" && !listed ? lines.map((l) => l.trim()).filter(Boolean).map((l) => `- ${l}`).join("\n") : text.trim();
    await saveOverviewSection(fs, story, title, content);
    await reload();
    setEditing(null);
  };

  return (
    <div className="panel">
      <h2>Overview</h2>
      <p className="sub">{sub}</p>
      <Logline story={story} />

      <div className="section-head">
        <h3>Synopsis</h3>
        {editing !== "synopsis" && (
          <button type="button" className="btn" aria-label="Edit synopsis" onClick={() => setEditing("synopsis")}>
            Edit
          </button>
        )}
      </div>
      {editing === "synopsis" ? (
        <EditBlock label="Synopsis" initial={project.synopsis} onSave={save("Synopsis")} onCancel={() => setEditing(null)} hint="The whole story in present tense, ending included." />
      ) : project.synopsis.trim() ? (
        <Markdown text={project.synopsis} />
      ) : (
        <p className="sub">No synopsis yet. One or two pages, beginning to end, is the usual length.</p>
      )}

      <div className="section-head">
        <h3>Landmarks</h3>
        {editing !== "landmarks" && (
          <button type="button" className="btn" aria-label="Edit landmarks" onClick={() => setEditing("landmarks")}>
            Edit
          </button>
        )}
      </div>
      {editing === "landmarks" ? (
        <EditBlock label="Landmarks" initial={project.landmarksText} rows={6} onSave={save("Landmarks")} onCancel={() => setEditing(null)} hint="The set pieces people will remember. One per line." />
      ) : project.landmarks.length ? (
        <ul className="landmarks">
          {project.landmarks.map((l, i) => (
            <li key={`${i}-${l}`}>
              <FlagIcon />
              <span>{l}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub">No landmarks yet: the big scenes the story is building toward.</p>
      )}

      <Readiness story={story} project={project} />
      <PromiseControl story={story} />
      <SecondOpinion story={story} synopsis={project.synopsis} reload={reload} />

      {story.importedFrom && <p className="sub imported-from">{`Imported from ${story.importedFrom}`}</p>}
      {project.imported.trim() && (
        <details className="imported">
          <summary>The imported note</summary>
          <Markdown text={project.imported} />
        </details>
      )}
    </div>
  );
}

function Logline({ story }: { story: Story }) {
  const { fs, refresh } = useVault();
  const [draft, setDraft] = useState(story.logline);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  useEffect(() => setDraft(story.logline), [story.logline]);

  const save = async () => {
    const next = draft.trim();
    if (!fs || next === story.logline) return;
    try {
      await setLogline(fs, story, next);
      setError("");
      await refresh();
      setSaved("Saved");
    } catch (e) {
      setError(`Skaldleaf couldn't save the logline. ${detail(e)}`);
    }
  };

  return (
    <>
      <label className="lbl" htmlFor="logline">
        Logline
      </label>
      <textarea
        id="logline"
        className="logline-edit"
        rows={3}
        value={draft}
        placeholder="One or two sentences: who wants what, and what stands in the way."
        onChange={(e) => {
          setDraft(e.target.value);
          setSaved("");
        }}
        onBlur={() => void save()}
      />
      <p className="saved" aria-live="polite">
        {saved}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function Readiness({ story, project }: { story: Story; project: Project }) {
  const items = readiness(story, factsOf(project));
  const ok = items.filter((i) => i.ok).length;
  const title = `Pitch-ready: ${ok} of ${items.length}`;
  return (
    <section className="readiness" aria-label={title}>
      <h3>{title}</h3>
      <p className="sub">This checks what readers expect to see, not how good the story is.</p>
      <ul>
        {items.map((i) => (
          <li key={i.label} className={i.ok ? "ok" : undefined}>
            <b>{i.label}</b>
            {!i.ok && <span>{i.next}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const RATINGS: [PromiseRating, string][] = [
  ["push", "Push"],
  ["develop", "Develop"],
  ["backburner", "Back burner"],
];

function PromiseControl({ story }: { story: Story }) {
  const { fs, refresh } = useVault();
  const [error, setError] = useState("");
  const rate = async (r: PromiseRating | null) => {
    if (!fs) return;
    try {
      await setPromise(fs, story, r, "writer");
      setError("");
      await refresh();
    } catch (e) {
      setError(`Skaldleaf couldn't save the rating. ${detail(e)}`);
    }
  };
  const caption = !story.promise
    ? "How promising is this idea to you? Your rating ranks it on the Within reach shelf."
    : story.promiseBy === "Claude"
      ? `Rated by Claude${story.promiseOn ? ` on ${story.promiseOn}` : ""}. Feedback, not a forecast. Your choice replaces it.`
      : "Your rating.";
  return (
    <section className="promise-box" aria-label="Promise">
      <h3>Promise</h3>
      <div className="status-seg" role="group" aria-label="Rate this idea">
        {RATINGS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={story.promise === value} onClick={() => {
            // Picking the same rating again only matters when it turns Claude's rating into the writer's own.
            if (story.promise !== value || story.promiseBy !== "writer") void rate(value);
          }}>
            {label}
          </button>
        ))}
      </div>
      <p className="sub">
        {caption}{" "}
        {story.promise && (
          <button type="button" className="linkish" onClick={() => void rate(null)}>
            Clear rating
          </button>
        )}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
