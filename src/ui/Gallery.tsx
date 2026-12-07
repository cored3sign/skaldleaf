import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FORMAT_LABELS, FORMATS, type Format } from "../domain/pipeline";
import { useMomentum } from "../state/MomentumContext";
import { useVault } from "../state/VaultContext";
import { TauriImportReader, type ImportReader } from "../storage/fs";
import { ImportDialog } from "./ImportDialog";
import { NewStoryDialog } from "./NewStoryDialog";
import { PlusIcon } from "./Icons";
import { animate, EASE_OUT, motionOK, SPRING } from "./motion";
import { inDevelopment, StoryCard } from "./StoryCard";
import { WeekPanel } from "./WeekPanel";
import { WelcomeBack, WithinReach } from "./WithinReach";

type Filter = "all" | "dev" | "push" | Format;
const SWATCH: Record<Format, string> = { film: "var(--film)", book: "var(--book)", game: "var(--game)" };

/** The one load moment: the surveyor's pen draws each card's route in turn. */
function surveyorPen(grid: HTMLElement) {
  if (!motionOK()) return;
  grid.querySelectorAll<HTMLElement>(".t").forEach((card, ci) => {
    const delay = 250 + ci * 110;
    const prog = card.querySelector<SVGPathElement>(".route .prog");
    if (prog && typeof prog.animate === "function" && typeof prog.getTotalLength === "function") {
      const len = prog.getTotalLength();
      prog.animate([{ strokeDasharray: `${len}`, strokeDashoffset: len }, { strokeDasharray: `${len}`, strokeDashoffset: 0 }], { duration: 900, delay, easing: EASE_OUT, fill: "backwards" });
    }
    card.querySelectorAll<SVGCircleElement>(".route .stop").forEach((stop, i) => {
      if (typeof stop.animate !== "function") return;
      stop.style.transformBox = "fill-box";
      stop.style.transformOrigin = "center";
      stop.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, delay: delay + i * 70, easing: SPRING, fill: "backwards" });
    });
  });
}

type Rects = Map<string, DOMRect>;
const cardRects = (grid: HTMLElement | null): Rects =>
  new Map([...(grid?.querySelectorAll<HTMLElement>(".t[data-key]") ?? [])].map((el) => [el.dataset.key ?? "", el.getBoundingClientRect()]));

/** FLIP: cards that stay glide from where they were; cards that arrive fade in. */
function reflow(grid: HTMLElement, before: Rects) {
  grid.querySelectorAll<HTMLElement>(".t[data-key]").forEach((el) => {
    const b = before.get(el.dataset.key ?? "");
    const a = el.getBoundingClientRect();
    if (b) {
      if (b.left !== a.left || b.top !== a.top) animate(el, [{ transform: `translate(${b.left - a.left}px, ${b.top - a.top}px)` }, { transform: "none" }], { duration: 520, easing: EASE_OUT });
    } else animate(el, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: EASE_OUT });
  });
}

const defaultReader = new TauriImportReader();

export function Gallery({ onOpen, reader = defaultReader }: { onOpen: (key: string) => void; reader?: ImportReader }) {
  const { stories, problems } = useVault();
  const { suggested } = useMomentum();
  const [filter, setFilter] = useState<Filter>("all");
  const [dialog, setDialog] = useState<"new" | "import" | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const drawn = useRef(false);
  const startButton = useRef<HTMLButtonElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const before = useRef<Rects | null>(null);

  useEffect(() => {
    if (drawn.current || !grid.current || stories.length === 0) return;
    drawn.current = true;
    surveyorPen(grid.current);
  }, [stories.length]);

  useLayoutEffect(() => {
    if (before.current && grid.current && motionOK()) reflow(grid.current, before.current);
    before.current = null;
  }, [filter]);

  const pick = (next: Filter) => {
    if (next === filter) return;
    before.current = cardRects(grid.current);
    setFilter(next);
  };
  const shown = stories.filter((s) => filter === "all" || (filter === "dev" ? inDevelopment(s) : filter === "push" ? s.promise === "push" : s.format === filter));
  const chip = (id: Filter, label: string, swatch?: string) => (
    <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => pick(id)}>
      {swatch && <span className="sw" style={{ background: swatch }} aria-hidden="true" />}
      {label}
    </button>
  );
  const close = () => {
    (dialog === "import" ? importButton : startButton).current?.focus();
    setDialog(null);
  };

  return (
    <div className="wrap">
      <div className="ghead">
        <h1>Your stories</h1>
        <p>Every story is a territory. Open one to develop it.</p>
        <div className="ghead-actions">
          <button type="button" className="btn" ref={importButton} onClick={() => setDialog("import")}>
            Import files
          </button>
          <button type="button" className="btn primary" ref={startButton} onClick={() => setDialog("new")}>
            Start a story
          </button>
        </div>
      </div>

      {problems.length > 0 && (
        <div className="problems" role="status">
          <p>{`${problems.length} ${problems.length === 1 ? "file" : "files"} couldn't be read as stories.`}</p>
          <ul>
            {problems.map((p) => (
              <li key={p.path}>
                <code>{p.path}</code> <span>{p.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <WelcomeBack />
      {stories.length > 0 && (
        <div className="momentum">
          <WithinReach onOpen={onOpen} />
          <WeekPanel />
        </div>
      )}

      <div className="filters" role="group" aria-label="Filter stories">
        {chip("all", `All ${stories.length}`)}
        {FORMATS.map((f) => chip(f, `${FORMAT_LABELS[f]} ${stories.filter((s) => s.format === f).length}`, SWATCH[f]))}
        <span className="sep" aria-hidden="true" />
        {chip("dev", `In development ${stories.filter(inDevelopment).length}`)}
        {chip("push", `Worth pushing ${stories.filter((s) => s.promise === "push").length}`)}
      </div>

      {stories.length === 0 ? (
        <div className="empty">
          <p>No stories yet. Start one, or import files you already have.</p>
        </div>
      ) : (
        <div className="grid" ref={grid}>
          {shown.map((s) => (
            <StoryCard key={s.path} story={s} onOpen={onOpen} suggested={suggested[s.key]} />
          ))}
          <button type="button" className="t newcard" aria-label="New story" onClick={() => setDialog("new")}>
            <PlusIcon />
            <span>New story</span>
            <em>Film, book, or game: each gets its own guide.</em>
          </button>
        </div>
      )}

      {dialog === "new" && <NewStoryDialog onClose={close} />}
      {dialog === "import" && <ImportDialog reader={reader} onClose={close} />}
    </div>
  );
}
