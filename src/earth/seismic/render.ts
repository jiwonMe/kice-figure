import {DiagramPainter} from "../../graphics/diagram.js";
import {labelBox, offsetLabel} from "../../graphics/diagram-label.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {northPath, offsetPoint} from "../../graphics/diagram-vector.js";
import {polygon, polyline, xy} from "../../graphics/projected.js";
import {paintCard} from "../../diagrams/card.js";
import {scaleMarks} from "../../maps/map-scale.js";
import type {SeismicMapMark} from "./types.js";
import {candidates, dimension, quantity, rim, study} from "./geometry.js";
import {type Caption, mapCaptions} from "./layout.js";

export function markStar(center: Point, r: number, count: number, fraction: number) {
  return polygon(
    ...Array.from({length: count * 2}, (_, i) => offsetPoint(center, 90 + (180 * i) / count, i % 2 ? r * fraction : r)),
  );
}
export function markDimension(p: DiagramPainter, a: Point, b: Point, arc: ReturnType<typeof dimension>, fs: number) {
  p.path("M" + xy(a) + "Q" + xy(arc.control) + " " + xy(b), p.strokeWidth * 0.74, undefined, "black", "butt", [
    0.19 * fs,
    0.14 * fs,
  ]);
}
export function captions(p: DiagramPainter, list: Caption[], fs: number, fill = "white") {
  for (const {value, at, dx, dy, field, surface} of list) {
    if (field && value.knockout && !value.circle && !value.box) {
      const b = labelBox(value, at, fs, dx, dy);
      p.rect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height, 0, fill);
      value.knockout = false;
    }
    offsetLabel(p, value, at, fs, dx, dy, surface);
  }
}

export function seismicMap(m: SeismicMapMark) {
  const {fontSize: fs = 21, strokeWidth: sw = 1.3, dotRadius: dot = fs * 0.18, scaleBar, north, construction: c} = m;
  const p = new DiagramPainter(sw);
  const point = (q: Point) => p.circle(q.x, q.y, dot, 0, "black");
  if (m.frameWidth) p.rect(0, 0, m.width, m.height, m.frameWidth);
  if (north) p.path(northPath(north, {x: north.x, y: north.y - north.height}, 1, 0.42), sw * 0.86);
  if (scaleBar) p.marks.push(...scaleMarks(scaleBar, scaleBar.km * m.kmScale));
  for (const s of m.stations) {
    if (!s.distance) continue;
    p.circle(s.x, s.y, s.distance * m.kmScale, sw);
    if (s.measure) {
      const edge = rim(s, m.kmScale);
      p.path(polyline(s, edge), sw * 0.84);
      markDimension(p, s, edge, dimension(s, edge, s.measure.bend ?? -fs * 0.75), fs);
    }
  }
  const g = study(m);
  if (c && g) {
    const w = c.lineWidth ?? sw * 0.68;
    if (c.chord !== false)
      for (const q of g.axes)
        if (q.chord) p.path(polyline(...q.chord), w, undefined, "black", "butt", c.dash ?? [fs * 0.24, fs * 0.12]);
    if (c.baseline) p.path(polyline(...g.stations) + (g.stations.length === 3 ? "Z" : ""), w);
    if (g.point) {
      if (c.rays) for (const s of g.stations) p.path(polyline(s, g.point), w);
      if (g.stations.length === 2 && c.foot) point(g.pair.foot);
      point(g.point);
    }
  }
  const pair = candidates(m);
  if (m.candidates && pair) {
    const r = m.candidates.radius ?? fs * 0.27;
    p.path(polyline(...pair.ends), sw * 0.74, undefined, "black", "butt", [fs * 0.25, fs * 0.1]);
    for (const q of pair.ends) p.path(markStar(q, r, 5, 0.39), sw * 0.7, "white");
  }
  for (const s of m.stations) {
    point(s);
    const box = s.card;
    if (box) {
      const text = quantity(box.text, s.distance, undefined, g?.stations.includes(s) ? g.depth : undefined);
      paintCard(
        p,
        box,
        {x: s.x + box.dx, y: s.y + box.dy},
        {owner: box, key: "text", text, fontSize: box.fontSize ?? fs},
        {x: -box.dx, y: -box.dy, radius: dot, strokeWidth: sw * 0.84},
      );
    }
  }
  captions(p, mapCaptions(m), fs);
  p.annotate(m.annotations);
  return p.group(m);
}
