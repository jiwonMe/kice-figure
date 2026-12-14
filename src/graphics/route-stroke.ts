import {type CurveRuler} from "./curve-ruler.js";
import type {DiagramPainter} from "./diagram.js";

export interface RouteStroke {
  /** Outer width is strokeWidth. A double stroke leaves two edges. */
  track?: "double" | "rail";
  innerRatio?: number;
  /** Centre to centre sleeper spacing in paper units. */
  tieSpacing?: number;
}
export const trackWidth = (style: RouteStroke & {strokeWidth?: number}) =>
  style.strokeWidth ?? (style.track === "double" ? 4.2 : 1.5);

/** Use readable defaults on first switch, retaining a custom size and the
 * unselected settings so an author can quickly compare the three styles. */
export function changeTrack(style: RouteStroke & {strokeWidth?: number}, track: RouteStroke["track"]) {
  const current = trackWidth(style);
  const width = track === "double" && current < 3 ? 4.2 : style.track === "double" && current === 4.2 ? 1.5 : current;
  return {track, strokeWidth: style.track === track ? current : width};
}

/** The line sample in the legend and the mapped route use the same
 * paper dimensions. Rulers are split at the antimeridian and globe rim. */
export function drawTrack(
  p: DiagramPainter,
  d: string,
  rulers: CurveRuler[],
  style: RouteStroke,
  width: number,
  stroke: string,
  dash?: number[],
) {
  p.path(d, width, undefined, stroke, "butt", dash);
  if (style.track === "double") {
    p.path(d, width * (style.innerRatio ?? 0.56), undefined, "white", "butt", dash);
  } else if (style.track === "rail") {
    const pitch = style.tieSpacing ?? width * 4.4;
    const ends: string[] = [];
    for (const ruler of rulers) {
      if (ruler.length < 1e-6) continue;
      const count = Math.max(1, Math.min(2000, Math.floor(ruler.length / pitch)));
      for (let i = 0; i < count; i++) {
        const q = ruler.at((i + 0.5) / count),
          angle = (q.angle * Math.PI) / 180;
        const x = Math.sin(angle) * width * 1.75,
          y = -Math.cos(angle) * width * 1.75;
        ends.push(
          "M" +
            (q.x - x).toFixed(3) +
            "," +
            (q.y - y).toFixed(3) +
            "L" +
            (q.x + x).toFixed(3) +
            "," +
            (q.y + y).toFixed(3),
        );
      }
    }
    if (ends.length) p.path(ends.join(""), width * 0.7, undefined, stroke, "butt");
  }
}
