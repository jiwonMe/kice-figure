import type {RouteStripMark} from "./types.js";
import {routeLayout} from "./layout.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
export function routeStrip(m: RouteStripMark) {
  const {rows, sw} = routeLayout(m);
  const p = new DiagramPainter(sw);
  for (const {path, stops, labels, row} of rows) {
    p.path(path, sw, row.fill ?? "white");
    for (const {
      center: {x, y},
      radius,
      fill,
    } of stops)
      p.circle(x, y, radius, sw, fill);
    for (const {text, origin, size, dy} of labels) offsetLabel(p, text, origin, size, 0, dy);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
