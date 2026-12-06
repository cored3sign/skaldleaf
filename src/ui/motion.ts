// Motion budget (design.md §8): animations run only in Full motion and when the system allows them.
export const EASE_OUT = "cubic-bezier(.16,1,.3,1)";
export const SPRING = "cubic-bezier(.34,1.56,.64,1)";

export function motionOK(): boolean {
  if (typeof document !== "undefined" && document.body?.dataset.motion === "calm") return false;
  return typeof window === "undefined" || typeof window.matchMedia !== "function" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Runs a Web Animation when motion is allowed and the element supports it. */
export function animate(el: Element | null | undefined, keyframes: Keyframe[], opts: KeyframeAnimationOptions): Animation | null {
  if (!el || !motionOK() || typeof (el as HTMLElement).animate !== "function") return null;
  return (el as HTMLElement).animate(keyframes, opts);
}

/** Draws an SVG stroke in, the way the surveyor's pen does. */
export function drawStroke(path: SVGGeometryElement, opts: KeyframeAnimationOptions): Animation | null {
  if (typeof path.getTotalLength !== "function") return null;
  const len = path.getTotalLength();
  return animate(path, [{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { easing: EASE_OUT, fill: "backwards", ...opts });
}
