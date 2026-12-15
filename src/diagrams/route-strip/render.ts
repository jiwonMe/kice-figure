import type {RouteStripMark} from "./types.js";
import {routeLayout} from "./layout.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
export function routeStrip(m: RouteStripMark) {
  const {rows, sw, hub, height, fs, line, box} = routeLayout(m);
  const p = new DiagramPainter(sw);
  if (box && line?.frame)
    p.rect(box.x, box.y, box.width, box.height, line.frame.strokeWidth ?? sw, line.frame.fill ?? "white");
  for (const {path, stops, labels, row, branch} of rows) {
    if (branch) {
      p.path(path, height, undefined, row.stroke ?? "#111111");
      p.path(branch.head, 0, row.stroke ?? "#111111");
    } else if (line) p.path(path, height, undefined, row.stroke ?? "black", "butt", line.dash);
    else p.path(path, sw, row.fill ?? "white");
    for (const {
      center: {x, y},
      radius,
      fill,
    } of stops) {
      if (radius === 0) continue;
      if (hub?.squareStops) p.rect(x - radius, y - radius, radius * 2, radius * 2, sw, fill);
      else p.circle(x, y, radius, sw, fill);
    }
    for (const {text, origin, size, dy} of labels) offsetLabel(p, text, origin, size, 0, dy);
  }
  if (hub) {
    p.circle(hub.center.x, hub.center.y, hub.radius, sw, hub.fill);
    offsetLabel(p, hub.label, hub.center, fs);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
