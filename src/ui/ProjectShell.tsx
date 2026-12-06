import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FORMAT_LABELS, PIPELINES } from "../domain/pipeline";
import type { Story } from "../domain/types";
import { useVault } from "../state/VaultContext";
import { setLogline, setStage } from "../storage/stories";
import { Contours } from "./Contours";
import { FORMAT_TINTS } from "./formats";
import { animate, drawStroke, EASE_OUT, motionOK, SPRING } from "./motion";
import { NotesRail } from "./NotesRail";
import { RouteLine } from "./RouteLine";
import { useToast } from "./Toast";
import { useProject } from "./useProject";

const detail = (e: unknown) => (e instanceof Error ? e.message : String(e));

const SECTIONS = ["Overview", "Story bible", "Characters", "Plotlines", "Scenes", "Draft", "Versions"] as const;
const AROUND = ["Project notes", "Pipeline checklist", "Submissions"] as const;
type Section = (typeof SECTIONS)[number] | (typeof AROUND)[number];
type Project = NonNullable<ReturnType<typeof useProject>["project"]>;

const COUNTS: Partial<Record<Section, (p: Project) => number>> = {
  Characters: (p) => p.characters.length,
  Plotlines: (p) => p.plotlines.length,
  Scenes: (p) => p.scenes.length,
  Versions: (p) => p.versions.length,
  "Project notes": (p) => p.notes.length,
};
const SVG = "http://www.w3.org/2000/svg";

/** The earned moment: a stake drops onto the current stop and a ripple spreads. Resolves when it has landed. */
function plantStake(route: HTMLElement | null): Promise<() => void> {
  const svg = route?.querySelector<SVGSVGElement>("svg.bigroute");
  const stop = svg?.querySelector<SVGCircleElement>(".stop.now");
  if (!svg || !stop || !motionOK() || typeof stop.animate !== "function") return Promise.resolve(() => {});
  const cx = Number(stop.getAttribute("cx"));
  const cy = Number(stop.getAttribute("cy"));
  const g = document.createElementNS(SVG, "g");
  const ripple = document.createElementNS(SVG, "circle");
  Object.entries({ class: "ripple", cx, cy, r: 7, fill: "none", stroke: "var(--route)", "stroke-width": 2 }).forEach(([k, v]) => ripple.setAttribute(k, String(v)));
  const stake = document.createElementNS(SVG, "g");
  const pole = document.createElementNS(SVG, "line");
  Object.entries({ x1: cx, y1: cy, x2: cx, y2: cy - 26, stroke: "#1b2b34", "stroke-width": 2 }).forEach(([k, v]) => pole.setAttribute(k, String(v)));
  const flag = document.createElementNS(SVG, "path");
  flag.setAttribute("d", `M ${cx + 1} ${cy - 26} h 13 l -3 5 l 3 5 h -13z`);
  flag.setAttribute("fill", "var(--route)");
  stake.append(pole, flag);
  g.append(ripple, stake);
  svg.appendChild(g);
  svg.style.overflow = "visible";
  animate(stake, [{ transform: "translateY(-40px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 520, easing: SPRING });
  ripple.style.transformBox = "fill-box";
  ripple.style.transformOrigin = "center";
  animate(ripple, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(4)", opacity: 0 }], { duration: 800, delay: 380, easing: EASE_OUT, fill: "forwards" });
  animate(stop, [{ fill: "#fff" }, { fill: "var(--route)" }], { duration: 300, delay: 420, fill: "forwards" });
  return new Promise((resolve) => setTimeout(() => resolve(() => g.remove()), 1050));
}

/** After the stage moves on, the new stop pops and the route stretches to meet it. */
function celebrate(route: HTMLElement | null) {
  const now = route?.querySelector<SVGCircleElement>(".bigroute .stop.now");
  if (now) {
    now.style.transformBox = "fill-box";
    now.style.transformOrigin = "center";
    animate(now, [{ transform: "scale(.4)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 600, easing: SPRING });
  }
  const prog = route?.querySelector<SVGPathElement>(".bigroute .prog");
  if (prog) drawStroke(prog, { duration: 700 });
}

export function ProjectShell({ storyKey, onBack }: { storyKey: string; onBack: () => void }) {
  const { stories, fs, refresh, status } = useVault();
  const story = stories.find((s) => s.key === storyKey);
  const { project, reload, error: loadError } = useProject(storyKey);
  const toast = useToast();
  const [section, setSection] = useState<Section>("Overview");
  const [busy, setBusy] = useState(false);
  const [stageError, setStageError] = useState("");
  const route = useRef<HTMLDivElement>(null);
  const surveyed = useRef(false);
  const stage = story?.stage;

  useEffect(() => {
    if (!surveyed.current) return;
    surveyed.current = false;
    celebrate(route.current);
  }, [stage]);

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

  const survey = async () => {
    if (!fs || busy || story.stage >= 8) return;
    setBusy(true);
    setStageError("");
    const cleanup = await plantStake(route.current);
    try {
      await setStage(fs, story, story.stage + 1);
      surveyed.current = true;
      await refresh();
      toast(`Stage surveyed: ${pipeline[story.stage - 1]}. Next: ${pipeline[story.stage]}.`, "flag");
    } catch (e) {
      setStageError(`Skaldleaf couldn't save the stage. ${detail(e)}`);
    } finally {
      cleanup();
      setBusy(false);
    }
  };

  const navItem = (name: Section) => {
    const count = project ? COUNTS[name]?.(project) : undefined;
    return (
      <li key={name}>
        <button type="button" aria-current={section === name} onClick={() => setSection(name)}>
          {name}
          {count !== undefined && (
            <>
              {" "}
              <small>{count}</small>
            </>
          )}
        </button>
      </li>
    );
  };
  const rail = section !== "Draft" && project;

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
          <div className="meta" ref={route}>
            <RouteLine stage={story.stage} big labels={pipeline} />
            {story.stage < 8 && (
              <button type="button" className="survey" disabled={busy} onClick={() => void survey()}>
                Mark stage {story.stage} surveyed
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
      <div className={rail ? "pbody rail-on" : "pbody"}>
        <nav className="subnav" aria-label={`${story.title} sections`}>
          <p className="pname">{story.title}</p>
          <p className="pfmt">{kind}</p>
          <ul>{SECTIONS.map(navItem)}</ul>
          <p className="grp">Around the story</p>
          <ul>{AROUND.map(navItem)}</ul>
        </nav>
        <div className="content">
          {loadError && (
            <p className="error" role="alert">
              {loadError}
            </p>
          )}
          {section === "Overview" ? <Overview story={story} /> : <Later name={section} />}
        </div>
        {rail && <NotesRail project={project} reload={reload} />}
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
