import type {WindFieldMark} from "./wind-types.js";
import {windLayout} from "./wind-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";

export function windField(m: WindFieldMark) {
  const {cells, barb, radius, fs, sw, reference} = windLayout(m);
  const p = new DiagramPainter(sw);
  // Two paths for the entire vector field keep a dense printed map lightweight.
  let shafts = "",
    heads = "";
  for (const q of cells) {
    if (!barb && !q.speed) continue;
    shafts += q.shaft;
    heads += q.head;
  }
  if (shafts) p.path(shafts);
  if (heads) p.path(heads, 0, "black");
  for (const {
    center: {x, y},
    cover,
    fill,
    speed,
  } of cells) {
    if (barb) {
      p.circle(x, y, radius, sw, cover === 1 ? "black" : "white");
      if (fill) p.path(fill, 0, "black");
    } else if (!speed) p.circle(x, y, sw * 1.3, 0, "black");
  }
  if (reference) {
    const {shaft, head, b, item} = reference;
    p.path(shaft);
    p.path(head, 0, "black");
    offsetLabel(p, item.label, b, fs, fs * 1.7);
  }
  p.annotate(m.annotations, sw);
  return p.group(m);
}
