import {DiagramPainter} from "../graphics/diagram.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {SignalTrace} from "./signal-types.js";
import type {WindowBox} from "./signal-window.js";

/** A cut through a Bézier area can have many islands. Clip the closed paths, not the measured vertices. */
export function paintTraceFill(
  p: DiagramPainter,
  series: SignalTrace,
  parts: {d: string; points: Point[]}[],
  baseline: number,
  yUnit: number,
  box: WindowBox,
) {
  if (!series.fill) return;
  let layer = p;
  if (series.fillSide) {
    const down = (series.fillSide === "above") === yUnit > 0;
    const {x, y, width, height} = box;
    const top = down ? Math.max(y, baseline) : y;
    const bottom = down ? y + height : Math.min(y + height, baseline);
    if (top >= bottom) return;
    const clip = "M" + [x, top] + "h" + width + "V" + bottom + "h" + -width + "Z";
    layer = new DiagramPainter(p.strokeWidth);
    p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(clip)}}, marks: layer.marks});
  }
  for (const {d, points} of parts)
    layer.path(d + "L" + [points.at(-1)!.x, baseline] + "L" + [points[0].x, baseline] + "Z", 0, series.fill);
}
