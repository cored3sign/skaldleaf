import { useEffect, useState, type CSSProperties } from "react";
import { FORMAT_LABELS, PIPELINES } from "../domain/pipeline";
import type { Story } from "../domain/types";
import { useVault } from "../state/VaultContext";
import { setLogline, setStage } from "../storage/stories";
import { Contours } from "./Contours";
import { FORMAT_TINTS } from "./formats";
import { RouteLine } from "./RouteLine";

const detail = (e: unknown) => (e instanceof Error ? e.message : String(e));

const SECTIONS = ["Overview", "Story bible", "Characters", "Plotlines", "Scenes", "Draft", "Versions"] as const;
const AROUND = ["Project notes", "Pipeline checklist", "Submissions"] as const;
type Section = (typeof SECTIONS)[number] | (typeof AROUND)[number];

export function ProjectShell({ storyKey, onBack }: { storyKey: string; onBack: () => void }) {
  const { stories, fs, refresh, status } = useVault();
  const story = stories.find((s) => s.key === storyKey);
  const [section, setSection] = useState<Section>("Overview");
  const [busy, setBusy] = useState(false);
  const [stageError, setStageError] = useState("");

  if (!story) {
    return (
      <div className="wrap">
        <button type="button" className="back" onClick={onBack}>
          <span aria-hidden="true">← </span>All stories
        </button>
        {status === "open" && stories.length > 0 && <p className="empty">This story's file is no longer in the vault. It may have been moved or renamed.</p>}
      </div>
    );
  }

  const { tint, deep } = FORMAT_TINTS[story.format];
  const pipeline = PIPELINES[story.format];
  const kind = `${story.form} · ${FORMAT_LABELS[story.format]}`;

  const completeStage = async () => {
    if (!fs || busy) return;
    setBusy(true);
    setStageError("");
    try {
      await setStage(fs, story, story.stage + 1);
      await refresh();
    } catch (e) {
      setStageError(`Skaldleaf couldn't save the stage. ${detail(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const navItem = (name: Section) => (
    <li key={name}>
      <button type="button" aria-current={section === name} onClick={() => setSection(name)}>
        {name}
      </button>
    </li>
  );

  return (
    <>
      <section className="phead" style={{ "--tint": tint, viewTransitionName: "story-plate" } as CSSProperties}>
        <Contours seed={story.key} tint={deep} w={1440} h={200} lines={7} />
        <div className="in">
          <button type="button" className="back" onClick={onBack}>
            <span aria-hidden="true">← </span>All stories
          </button>
          <span className="ref">{kind}</span>
          <h1>{story.title}</h1>
          <div className="meta">
            <RouteLine stage={story.stage} big labels={pipeline} />
            {story.stage < 8 && (
              <button type="button" className="survey" disabled={busy} onClick={() => void completeStage()}>
                Complete stage {story.stage}
              </button>
            )}
          </div>
          {stageError && (
            <p className="error stage-error" role="alert">
              {stageError}
            </p>
          )}
        </div>
      </section>
      <div className="pbody">
        <nav className="subnav" aria-label={`${story.title} sections`}>
          <p className="pname">{story.title}</p>
          <p className="pfmt">{kind}</p>
          <ul>{SECTIONS.map(navItem)}</ul>
          <p className="grp">Around the story</p>
          <ul>{AROUND.map(navItem)}</ul>
        </nav>
        <div className="content">{section === "Overview" ? <Overview story={story} /> : <Later name={section} />}</div>
      </div>
    </>
  );
}

function Overview({ story }: { story: Story }) {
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
    <div className="panel">
      <h2>Overview</h2>
      <p className="sub">
        {story.form} · {FORMAT_LABELS[story.format]}
      </p>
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
      {story.importedFrom && <p className="sub">{`Imported from ${story.importedFrom}`}</p>}
    </div>
  );
}

function Later({ name }: { name: Section }) {
  return (
    <div className="panel">
      <h2>{name}</h2>
      <p className="sub">{`${name} arrives in a later phase.`}</p>
    </div>
  );
}
