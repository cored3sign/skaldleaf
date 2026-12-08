import { useState } from "react";
import { EMBLEMS, emblemFor, pickEmblem, type Emblem } from "../domain/emblems";
import type { Story } from "../domain/types";
import { useVault } from "../state/VaultContext";
import { setEmblem } from "../storage/stories";
import { detail } from "./sections/EditBlock";

/** One line drawing, drawn in the current colour. */
export function EmblemArt({ emblem, className }: { emblem: Emblem; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-emblem={emblem.id}>
      {emblem.paths.map((p, i) =>
        typeof p === "string" ? <path key={i} d={p} /> : <path key={i} d={p.d} transform={p.rotate ? `rotate(${p.rotate} 50 50)` : undefined} strokeDasharray={p.dash} />,
      )}
    </svg>
  );
}

/** The header's faint drawing, and a picker to choose another or go back to automatic. */
export function HeaderEmblem({ story, color }: { story: Story; color: string }) {
  const { fs, refresh } = useVault();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const shown = emblemFor(story);
  const auto = EMBLEMS.find((e) => e.id === pickEmblem(story))!;

  const choose = async (id: string | null) => {
    if (!fs) return;
    try {
      await setEmblem(fs, story, id);
      setError("");
      setOpen(false);
      await refresh();
    } catch (e) {
      setError(`Skaldleaf couldn't save the drawing. ${detail(e)}`);
    }
  };

  const option = (e: Emblem, label: string, pressed: boolean, id: string | null) => (
    <button key={label} type="button" className="eopt" aria-label={label} title={label} aria-pressed={pressed} onClick={() => void choose(id)}>
      <EmblemArt emblem={e} />
    </button>
  );

  return (
    <>
      <div className="emblem" style={{ color }}>
        <EmblemArt emblem={shown} />
      </div>
      <div className="emblem-ctl">
        <button type="button" className="linkish" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          Change drawing
        </button>
        {open && (
          <div
            className="epicker"
            role="group"
            aria-label="Drawings"
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
            }}
          >
            {option(auto, `${auto.label} (automatic)`, !story.emblem, null)}
            {EMBLEMS.filter((e) => e.id !== auto.id).map((e) => option(e, e.label, story.emblem === e.id, e.id))}
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );
}
