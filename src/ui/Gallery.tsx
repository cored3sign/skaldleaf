import { useEffect, useRef, useState } from "react";
import { FORMAT_LABELS, FORMATS, type Format } from "../domain/pipeline";
import { useVault } from "../state/VaultContext";
import { TauriImportReader, type ImportReader } from "../storage/fs";
import { ImportDialog } from "./ImportDialog";
import { NewStoryDialog } from "./NewStoryDialog";
import { StoryCard } from "./StoryCard";

type Filter = "all" | Format;
const SWATCH: Record<Format, string> = { film: "var(--film)", book: "var(--book)", game: "var(--game)" };

const motionOK = () => typeof window.matchMedia !== "function" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The one load moment: the surveyor's pen draws each card's route in turn. */
function surveyorPen(grid: HTMLElement) {
  if (!motionOK()) return;
  grid.querySelectorAll<HTMLElement>(".t").forEach((card, ci) => {
    const delay = 250 + ci * 110;
    const prog = card.querySelector<SVGPathElement>(".route .prog");
    if (prog && typeof prog.animate === "function" && typeof prog.getTotalLength === "function") {
      const len = prog.getTotalLength();
      prog.animate([{ strokeDasharray: `${len}`, strokeDashoffset: len }, { strokeDasharray: `${len}`, strokeDashoffset: 0 }], { duration: 900, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    }
    card.querySelectorAll<SVGCircleElement>(".route .stop").forEach((stop, i) => {
      if (typeof stop.animate !== "function") return;
      stop.style.transformBox = "fill-box";
      stop.style.transformOrigin = "center";
      stop.animate([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, delay: delay + i * 70, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" });
    });
  });
}

const defaultReader = new TauriImportReader();

export function Gallery({ onOpen, reader = defaultReader }: { onOpen: (key: string) => void; reader?: ImportReader }) {
  const { stories, problems } = useVault();
  const [filter, setFilter] = useState<Filter>("all");
  const [dialog, setDialog] = useState<"new" | "import" | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const drawn = useRef(false);
  const startButton = useRef<HTMLButtonElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (drawn.current || !grid.current || stories.length === 0) return;
    drawn.current = true;
    surveyorPen(grid.current);
  }, [stories.length]);

  const shown = stories.filter((s) => filter === "all" || s.format === filter);
  const chip = (id: Filter, label: string, swatch?: string) => (
    <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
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

      <div className="filters" role="group" aria-label="Filter stories">
        {chip("all", `All ${stories.length}`)}
        {FORMATS.map((f) => chip(f, `${FORMAT_LABELS[f]} ${stories.filter((s) => s.format === f).length}`, SWATCH[f]))}
      </div>

      {stories.length === 0 ? (
        <div className="empty">
          <p>No stories yet. Start one, or import files you already have.</p>
        </div>
      ) : (
        <div className="grid" ref={grid}>
          {shown.map((s) => (
            <StoryCard key={s.path} story={s} onOpen={onOpen} />
          ))}
        </div>
      )}

      {dialog === "new" && <NewStoryDialog onClose={close} />}
      {dialog === "import" && <ImportDialog reader={reader} onClose={close} />}
    </div>
  );
}
