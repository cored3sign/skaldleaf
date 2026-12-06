import type { ReactNode } from "react";
import type { FountainEl } from "../../domain/fountain";

/** A screenplay page laid out from Fountain elements; the scene `current` is highlighted. */
export function Sheet({ els, current = -2 }: { els: FountainEl[]; current?: number }) {
  const groups: { scene: number; items: FountainEl[] }[] = [];
  for (const e of els) {
    const last = groups[groups.length - 1];
    if (last && last.scene === e.scene) last.items.push(e);
    else groups.push({ scene: e.scene, items: [e] });
  }
  const body: ReactNode = groups.map((g) => (
    <div key={g.scene} className={g.scene === current ? "scene on" : "scene"} data-scene={g.scene}>
      {g.items.map((e) => (
        <div key={e.line} className={e.t}>
          {e.s}
        </div>
      ))}
    </div>
  ));
  return <div className="sheet">{els.length ? body : <p className="act empty-page">The page fills in as you write.</p>}</div>;
}
