import type {MapPin} from "../world-types.js";
import {DiagramPainter} from "../../graphics/diagram.js";
import {circleArc} from "../../charts/radial-geometry.js";
import {radarPath} from "../../charts/radar-geometry.js";
import {windLayout, windKey} from "./geometry.js";
import {windStroke, type WindStyle} from "./model.js";

const ink = "#181818";
export function paintWind(
  s: WindStyle,
  p: MapPin,
  ax: number,
  ay: number,
  wires: DiagramPainter,
  boxes: DiagramPainter,
) {
  const rose = p.windRose!;
  const g = windLayout(s, rose, {x: ax, y: ay});
  const sw = windStroke(s),
    b = new DiagramPainter(sw);
  if (Math.hypot(g.x - ax, g.y - ay) > g.r) {
    wires.line(ax, ay, g.x, g.y, sw * 0.78, ink);
    wires.circle(ax, ay, sw * 1.85, 0, ink);
  }
  b.circle(0, 0, g.r, 0, "white");
  b.path(radarPath(g.samples), sw, s.fill ?? "#e5e5e5", ink);
  if (g.inner > 0) b.circle(0, 0, g.inner, sw * 0.66, "white", ink);
  for (const q of g.ticks) b.circle(0, 0, q.r, sw * 0.66, undefined, ink);
  boxes.marks.push(b.group(g));
}
export function windLegendMarks(s?: WindStyle) {
  const k = windKey(s);
  if (!s || !k) return [];
  const {x, y, box, fs, r, inner, side, lines, textY, l, ticks} = k;
  const sw = windStroke(s);
  const b = new DiagramPainter(sw * 0.78);
  b.rect(0, 0, box.width, box.height, l.frameWidth ?? sw * 0.78, "white", ink);
  const d = new DiagramPainter(sw * 0.72);
  if (inner) d.circle(0, 0, inner);
  for (const t of ticks) d.path(circleArc(t.r, side === 1 ? 180 : 270, 270));
  d.line(0, inner, 0, r);
  d.line(side * inner, 0, side * r, 0);
  const nfs = Math.min(fs, ((r - inner) / ticks.length) * 1.26);
  for (const [i, t] of ticks.entries()) {
    const unit = i === ticks.length - 1;
    d.text(side * fs * 0.13, t.r - nfs * 0.11, String(t.value) + (unit && side === 1 ? "(%)" : ""), {
      fontSize: nfs,
      align: side === 1 ? "left" : "right",
    });
  }
  if (side < 0) d.text(-fs * 0.66, r + nfs * 0.91, "(%)", {fontSize: nfs, align: "right"});
  const gap = r + fs * 0.83;
  for (const [i, name] of ["북", "동", "남", "서"].entries())
    d.text([0, gap, 0, -gap][i], [-gap, 0, gap, 0][i], name, {fontSize: fs});
  b.marks.push(d.group({x, y}));
  const left = x - fs * 3.15,
    indent = fs * 1.36;
  if (l.sample === "line") b.line(left, textY, left + fs, textY, sw * 1.2);
  else b.rect(left, textY - fs * 0.41, fs * 1.13, fs * 0.82, sw, s.fill ?? "#e5e5e5");
  for (const [i, line] of lines.entries())
    b.text(left + indent, textY + i * fs * 1.24, line, {fontSize: fs, align: "left"}, l, "label");
  return [b.group(box)];
}
