// Celebrations in proportion (momentum design, "What counts as a win"). Calm mode and reduced motion skip all of them;
// the toast and the logbook line still happen.
import type { WinSize } from "../state/MomentumContext";
import { animate, drawStroke, EASE_OUT, motionOK, SPRING } from "./motion";

const SVG = "http://www.w3.org/2000/svg";

/** Small: the route's progress line runs its last stretch again. */
function nudge(svg: SVGSVGElement) {
  const prog = svg.querySelector<SVGPathElement>(".prog");
  if (!prog || typeof prog.getTotalLength !== "function") return;
  const len = prog.getTotalLength();
  animate(prog, [{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len * 0.18 }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { duration: 520, easing: EASE_OUT });
}

/** Medium: the current stop is stamped onto the map. */
function stamp(svg: SVGSVGElement) {
  const stop = svg.querySelector<SVGCircleElement>(".stop.now");
  if (!stop) return;
  stop.classList.remove("stamp");
  void stop.getBoundingClientRect();
  stop.classList.add("stamp");
  setTimeout(() => stop.classList.remove("stamp"), 900);
}

/** Big: the route runs off the map's edge toward the horizon. */
function offTheMap(svg: SVGSVGElement) {
  const stops = svg.querySelectorAll<SVGCircleElement>(".stop");
  const last = stops[stops.length - 1];
  if (!last) return;
  const x = Number(last.getAttribute("cx"));
  const y = Number(last.getAttribute("cy"));
  const width = svg.viewBox?.baseVal?.width || x + 40;
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("class", "route-off");
  path.setAttribute("d", `M ${x} ${y} C ${x + 30} ${y - 14}, ${width + 20} ${y - 18}, ${width + 80} ${y - 26}`);
  svg.appendChild(path);
  svg.style.overflow = "visible";
  drawStroke(path, { duration: 1200 });
  const now = svg.querySelector<SVGCircleElement>(".stop.now");
  if (now) {
    now.style.transformBox = "fill-box";
    now.style.transformOrigin = "center";
    animate(now, [{ transform: "scale(1)" }, { transform: "scale(1.6)" }, { transform: "scale(1)" }], { duration: 700, easing: SPRING });
  }
  setTimeout(() => path.remove(), 1800);
}

/** Plays the celebration for a win of this size on a project header's route. */
export function celebrate(size: WinSize, route: HTMLElement | null): void {
  const svg = route?.querySelector<SVGSVGElement>("svg.bigroute");
  if (!svg || !motionOK()) return;
  if (size === "small") nudge(svg);
  else if (size === "medium") stamp(svg);
  else offTheMap(svg);
}
