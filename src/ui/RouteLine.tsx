// A story's route through its eight pipeline stages. Ported from the prototype's routeSVG.

const stopClass = (i: number, stage: number) => (i < stage - 1 ? "done" : i === stage - 1 ? "now" : "");

export function RouteLine({ stage, total = 8, big = false, labels }: { stage: number; total?: number; big?: boolean; labels?: readonly string[] }) {
  // Big route: each stop sits at the centre of an equal column so its label can wrap inside it.
  const W = big ? 760 : 300;
  const y = big ? 14 : 11;
  const step = big ? W / total : (W - 16) / (total - 1);
  const pad = big ? step / 2 : 8;
  const xs = Array.from({ length: total }, (_, i) => pad + i * step);
  const svg = (
    <svg className={big ? "bigroute" : "route"} viewBox={`0 0 ${W} ${big ? 28 : 22}`} aria-hidden="true">
      <line className="base" x1={xs[0]} y1={y} x2={xs[total - 1]} y2={y} />
      {stage > 1 && <path className="prog" d={`M ${xs[0]} ${y} L ${xs[stage - 1]} ${y}`} />}
      {xs.map((x, i) => {
        const cls = stopClass(i, stage);
        const r = big ? (cls === "now" ? 7 : 5.5) : cls === "now" ? 5.5 : 4;
        return <circle key={i} className={`stop ${cls}`.trim()} cx={x} cy={y} r={r} />;
      })}
    </svg>
  );
  if (!big) return svg;
  return (
    <div className="routewrap">
      {labels && <span className="sr">{`Stage ${stage} of ${total}: ${labels[stage - 1]}`}</span>}
      {svg}
      {labels && (
        <ol className="rlabels" aria-hidden="true">
          {labels.map((n, i) => (
            <li key={n} className={stopClass(i, stage) || undefined}>
              {n}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
