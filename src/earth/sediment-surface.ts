import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {surfaceLayout, sideView} from "./sediment-surface-geometry.js";
import {paintDish} from "./sediment-dish.js";
import {reliefBands} from "./sediment-relief.js";
import type {SedimentSurfaceMark as Surface} from "./sediment-surface-types.js";

export function sedimentSurface(m: Surface) {
  const g = surfaceLayout(m);
  const p = new DiagramPainter(g.sw);
  if (g.dish) {
    paintDish(p, m, g);
    const side = sideView(m, g);
    if (side) {
      const q = new DiagramPainter(g.sw);
      paintDish(q, m, side.g);
      p.marks.push(q.group(side));
    }
  } else for (const b of reliefBands(g)) p.path(b.d, 0, b.ink);
  offsetLabel(p, m.caption, g.caption, g.fs);
  p.annotate(m.annotations);
  return p.group(m);
}
