import {DiagramPainter} from "../../graphics/diagram.js";
import {offsetLabel} from "../../graphics/diagram-label.js";
import {curvePath} from "../../graphics/cubic.js";
import {polyline, xy} from "../../graphics/projected.js";
import type {RadialGradient} from "vega";
import {profileGeometry, type ProfileGeometry} from "./geometry.js";
import {flowGeometry, type Flow} from "./flow.js";
import type {TerrainProfileMark as Profile} from "./types.js";
import {dotSize, hasDot, profileLabels, type ProfileCaption} from "./layout.js";

export function surfaceFill(m: Profile): string | RadialGradient | undefined {
  const fill = m.fill ?? "#dedede";
  if (fill === "none") return;
  if (!m.shade) return fill;
  return {
    gradient: "radial",
    x1: 0.5,
    y1: 0.52,
    r1: 0,
    x2: 0.5,
    y2: 0.55,
    r2: 0.61,
    stops: [
      {offset: 0, color: "#f0f0f0"},
      {offset: 0.62, color: "#e6e6e6"},
      {offset: 1, color: fill},
    ],
  };
}
function windArrow(p: DiagramPainter, a: Flow, sw: number) {
  const {line, head, tip} = a;
  let i = line.length - 2;
  while (i > 0 && Math.hypot(tip.x - line[i].x, tip.y - line[i].y) < head) i--;
  if (i > 0) p.path(polyline(...line.slice(0, i + 1)), sw, undefined, "black", "round");
  if (Math.hypot(tip.x - line[i].x, tip.y - line[i].y) > 1e-7) p.arrow(line[i], tip, sw, head, head * 0.68);
}
function measure(p: DiagramPainter, m: Profile, g: ProfileGeometry, i: number, notes: ProfileCaption[]) {
  const q = m.points[i],
    measure = q.measure;
  if (!measure || q.elevation <= (m.datum ?? 0)) return;
  const fs = m.fontSize ?? 21;
  const sw = measure.strokeWidth ?? m.guideWidth ?? fs * 0.042;
  const a = g.knots[i],
    x = a.x,
    top = a.y + (hasDot(m, i) ? dotSize(m) : 0),
    bottom = m.height;
  if (bottom <= top) return;
  const dashed = measure.kind === "drop";
  function piece(start: number, end: number, from: boolean, to: boolean) {
    if (end - start < 0.01) return;
    if (dashed || (!from && !to)) p.line(x, start, x, end, sw, "black", dashed ? [fs * 0.21, fs * 0.13] : undefined);
    else {
      const lo = {x, y: end},
        hi = {x, y: start};
      const size = Math.min(fs * 0.42, (end - start) * (from && to ? 0.36 : 0.7));
      p.arrow(from ? lo : hi, from ? hi : lo, sw, size, size * 0.67, from && to);
    }
  }
  if (measure.square) {
    const side = Math.min(fs * 0.7, (bottom - top) * 0.117);
    p.path("M" + xy({x, y: bottom - side}) + "h" + side + "v" + side, sw);
  }
  const b = notes.find((v) => v.path[0] === "points" && v.path[1] === i && v.path[2] === "measure")?.box;
  if (b && Math.abs(b.x - x) <= b.width / 2 && b.y + b.height * 0.48 > top && b.y - b.height * 0.48 < bottom) {
    piece(top, b.y - b.height * 0.48, true, false);
    piece(b.y + b.height * 0.48, bottom, false, true);
  } else piece(top, bottom, true, true);
}
export function terrainProfile(m: Profile) {
  const {width, height, fontSize: fs = 21, strokeWidth: sw = 1.15, guideWidth: line = fs * 0.042} = m;
  const p = new DiagramPainter(sw || line);
  const g = profileGeometry(m),
    {knots, levels} = g;
  const path = curvePath(knots);
  const notes = profileLabels(m, g);
  const fill = surfaceFill(m);
  if (fill) p.path(path + "V" + height + "H" + knots[0].x + "Z", 0, fill);
  for (const {x, y, guide} of levels)
    p.line(0, y, x, y, guide.strokeWidth ?? line, "black", guide.dash ?? [fs * 0.19, fs * 0.1]);
  if (sw) p.path(path, sw, undefined, "black", "round");
  if (m.ground !== false) {
    const start = m.groundDash ? knots[0].x : 0,
      end = m.groundDash ? knots[knots.length - 1].x : width;
    if (start > 0) p.line(0, height, start, height, line);
    p.line(start, height, end, height, line, "black", m.groundDash);
    if (end < width) p.line(end, height, width, height, line);
  }
  if (m.axis) p.arrow({x: 0, y: height}, {x: 0, y: 0}, line, fs * 0.56, fs * 0.36);
  for (const [i, k] of knots.entries()) {
    measure(p, m, g, i, notes);
    if (hasDot(m, i)) p.circle(k.x, k.y, dotSize(m), 0, "black");
  }
  for (const a of flowGeometry(m, g)) windArrow(p, a, m.wind?.strokeWidth ?? line);
  for (const n of notes) offsetLabel(p, n.label, n.anchor, fs, n.dx, n.dy, n.dot);
  p.annotate(m.annotations);
  return p.group(m);
}
