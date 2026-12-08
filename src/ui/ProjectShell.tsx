import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FORMAT_LABELS, PIPELINES } from "../domain/pipeline";
import { useMomentum } from "../state/MomentumContext";
import { useVault } from "../state/VaultContext";
import { celebrate as celebrateWin } from "./celebrate";
import { setStage } from "../storage/stories";
import { Contours } from "./Contours";
import { HeaderEmblem } from "./Emblem";
import { FORMAT_TINTS } from "./formats";
import { animate, drawStroke, EASE_OUT, motionOK, SPRING } from "./motion";
import { HeaderProgress } from "./HeaderProgress";
import { NotesRail } from "./NotesRail";
import { RouteLine } from "./RouteLine";
import { Bible } from "./sections/Bible";
import { Characters } from "./sections/Characters";
import { Draft } from "./sections/Draft";
import { Overview } from "./sections/Overview";
import { Pipeline } from "./sections/Pipeline";
import { Plotlines } from "./sections/Plotlines";
import { Scenes } from "./sections/Scenes";
import { Submissions } from "./sections/Submissions";
import { Versions } from "./sections/Versions";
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
  const { record, lastWin } = useMomentum();
  const [section, setSection] = useState<Section>("Overview");
  const [busy, setBusy] = useState(false);
  const [stageError, setStageError] = useState("");
  const route = useRef<HTMLDivElement>(null);
  const surveyed = useRef(false);
  const stage = story?.stage;

  // Wins recorded for this story play their celebration on the header's route; earlier ones don't replay on arrival.
  const played = useRef(lastWin?.n ?? 0);
  useEffect(() => {
    if (!lastWin || lastWin.n === played.current) return;
    played.current = lastWin.n;
    if (lastWin.win.key === storyKey && !lastWin.win.celebrated) celebrateWin(lastWin.win.size, route.current);
  }, [lastWin, storyKey]);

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
      const name = pipeline[story.stage - 1];
      const met = story.goal?.stage === story.stage;
      await record([
        ...(met ? [{ size: "medium" as const, story: story.title, key: story.key, text: `Goal met: finished stage ${story.stage}`, toast: `Goal met: ${name} is finished. Next: ${pipeline[story.stage]}.`, celebrated: true }] : []),
        { size: "medium", story: story.title, key: story.key, text: `Stage surveyed: ${name}`, toast: `Stage surveyed: ${name}. Next: ${pipeline[story.stage]}.`, celebrated: true },
      ]);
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
  const rail = section !== "Draft" && section !== "Project notes" && project;

  return (
    <>
      <section className="phead" style={{ "--tint": tint, viewTransitionName: "story-plate" } as CSSProperties}>
        <Contours seed={story.key} tint={deep} w={1440} h={200} lines={7} />
        <HeaderEmblem story={story} color={deep} />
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
          <HeaderProgress
            story={story}
            busy={busy}
            onSurvey={() => void survey()}
            onShow={(id) => {
              setSection("Pipeline checklist");
              requestAnimationFrame(() => document.getElementById(`task-${id}`)?.scrollIntoView?.({ block: "center" }));
            }}
          />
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
          {!project ? (
            !loadError && <p className="sub">Reading {story.title}…</p>
          ) : section === "Overview" ? (
            <Overview story={story} project={project} reload={reload} />
          ) : section === "Story bible" ? (
            <Bible project={project} reload={reload} />
          ) : section === "Characters" ? (
            <Characters project={project} reload={reload} />
          ) : section === "Scenes" ? (
            <Scenes project={project} reload={reload} />
          ) : section === "Plotlines" ? (
            <Plotlines project={project} reload={reload} />
          ) : section === "Draft" ? (
            <Draft project={project} reload={reload} />
          ) : section === "Versions" ? (
            <Versions project={project} reload={reload} />
          ) : section === "Pipeline checklist" ? (
            <Pipeline story={story} onSurvey={survey} busy={busy} />
          ) : section === "Submissions" ? (
            <Submissions project={project} reload={reload} />
          ) : (
            <NotesRail project={project} reload={reload} variant="panel" />
          )}
        </div>
        {rail && <NotesRail project={project} reload={reload} />}
      </div>
    </>
  );
}
