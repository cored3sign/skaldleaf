// Survey-map contour lines, seeded so each story keeps its own terrain. Ported from the prototype.

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(str: string): number {
  let h = 7;
  for (const c of str) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}

export function Contours({ seed, tint, w = 320, h = 104, lines = 5 }: { seed: string; tint: string; w?: number; h?: number; lines?: number }) {
  const r = rng(hash(seed));
  const paths = Array.from({ length: lines }, (_, i) => {
    const y = h * (0.18 + (0.72 * i) / (lines - 1 || 1)) + (r() - 0.5) * 10;
    const a = 6 + r() * 14;
    const b = 6 + r() * 14;
    const d = `M -20 ${y.toFixed(1)} C ${w * 0.2} ${(y - a).toFixed(1)}, ${w * 0.35} ${(y + b).toFixed(1)}, ${w * 0.5} ${y.toFixed(1)} S ${w * 0.8} ${(y - a).toFixed(1)}, ${w + 20} ${(y + b * 0.4).toFixed(1)}`;
    return <path key={i} d={d} fill="none" stroke={tint} strokeOpacity={(0.28 + i * 0.05).toFixed(2)} strokeWidth="1.3" />;
  });
  const lx = w * (0.55 + r() * 0.3);
  const ly = h * (0.3 + r() * 0.4);
  return (
    <svg className="contours" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {paths}
      <path d={`M ${lx - 40} ${ly} c 10 -18, 50 -22, 66 -4 s 8 26, -16 30 s -58 -6, -50 -26z`} fill={tint} fillOpacity=".16" />
    </svg>
  );
}
