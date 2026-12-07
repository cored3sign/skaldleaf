import { memo } from "react";
import type { FountainEl } from "../../domain/fountain";

const same = (a: FountainEl[], b: FountainEl[]) => a.length === b.length && a.every((e, i) => e.t === b[i].t && e.s === b[i].s && e.line === b[i].line);

/** One scene of the page; skipped on re-render when its elements and highlight are unchanged. */
const SceneGroup = memo(
  function SceneGroup({ scene, items, on }: { scene: number; items: FountainEl[]; on: boolean }) {
    return (
      <div className={on ? "scene on" : "scene"} data-scene={scene}>
        {items.map((e) => (
          <div key={e.line} className={e.t}>
            {e.s}
          </div>
        ))}
      </div>
    );
  },
  (a, b) => a.scene === b.scene && a.on === b.on && same(a.items, b.items),
);

/** A screenplay page laid out from Fountain elements; the scene `current` is highlighted. */
export function Sheet({ els, current = -2 }: { els: FountainEl[]; current?: number }) {
  const groups: { scene: number; items: FountainEl[] }[] = [];
  for (const e of els) {
    const last = groups[groups.length - 1];
    if (last && last.scene === e.scene) last.items.push(e);
    else groups.push({ scene: e.scene, items: [e] });
  }
  return (
    <div className="sheet">
      {els.length ? groups.map((g) => <SceneGroup key={g.scene} scene={g.scene} items={g.items} on={g.scene === current} />) : <p className="act empty-page">The page fills in as you write.</p>}
    </div>
  );
}
