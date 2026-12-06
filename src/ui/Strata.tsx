// The cross-section under a character's surface: banded rock with contour seams.
export function StrataLines() {
  const paths = Array.from({ length: 9 }, (_, i) => {
    const y = 30 + i * 34;
    return <path key={i} d={`M -10 ${y} C 120 ${y - 14}, 220 ${y + 16}, 360 ${y} S 620 ${y - 12}, 900 ${y + 6}`} />;
  });
  return (
    <svg viewBox="0 0 880 330" preserveAspectRatio="none" aria-hidden="true">
      {paths}
    </svg>
  );
}
