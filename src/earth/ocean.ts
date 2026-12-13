import type {LinearGradient} from "vega";
import type {OceanWaveMark} from "./ocean-types.js";
import {oceanLayout} from "./ocean-geometry.js";
import {curvePath} from "../graphics/cubic.js";
import {tree} from "../graphics/landmark.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {curvedArrow, diagramGuide} from "../graphics/diagram-guides.js";
import {orbitArc, orbitPoint} from "./orbit-geometry.js";

const shade = (fill: string, end?: string): LinearGradient | string =>
  end
    ? {
        gradient: "linear",
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        stops: [
          {offset: 0, color: fill},
          {offset: 1, color: end},
        ],
      }
    : fill;
export function oceanWave(m: OceanWaveMark) {
  const {width: w, depth: d, strokeWidth: sw = 1.1, bottom, mean, travel: t} = m;
  const p = new DiagramPainter(sw);
  const {surface, particles, stations, guides, travel, fs} = oceanLayout(m);
  const wave = curvePath(surface.knots);
  const start = surface.knots[0],
    end = surface.knots.at(-1)!;
  p.path(wave + "L" + [end.x, d] + "H" + start.x + "Z", 0, shade(m.water ?? "#d9d9d9", m.waterEnd));
  p.path(wave, m.surfaceWidth ?? sw);
  if (mean) {
    const solid = mean.solidFrom ?? w,
      weight = mean.strokeWidth ?? sw * 0.8;
    p.path("M0,0H" + solid, weight, undefined, "black", undefined, mean.dash);
    if (solid < w) p.line(solid, 0, w, 0, weight);
  }
  if (bottom) {
    const line = curvePath(bottom);
    p.path(line + "L" + [bottom.at(-1)!.x, d] + "H" + bottom[0].x + "Z", 0, shade(m.land ?? "#aaa", m.landEnd));
    p.path(line);
  }
  if (m.frame) {
    const sky = m.sky ?? m.amplitude * 2;
    if (m.frame === "full") p.rect(0, -sky, w, d + sky);
    else p.path("M0," + start.y + "V" + d + "H" + w + "V" + Math.min(end.y, bottom?.at(-1)?.y ?? end.y));
  }
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {item, p: q, mid, end: floor} of stations) {
    if (item.tree) tree(p, q, item.tree.height, item.tree.width);
    if (item.depth) {
      const {label, gap = 0, dash, headSize: h = fs * 0.48} = item.depth;
      const dy = Math.abs(floor.y - q.y),
        s = Math.sign(floor.y - q.y);
      if (dy > gap * 2) {
        if (dash)
          p.path("M" + [q.x, q.y + s * gap] + "V" + (floor.y - s * gap), sw * 0.85, undefined, "black", "butt", dash);
        else p.arrow({x: q.x, y: q.y + s * gap}, {x: q.x, y: floor.y - s * gap}, sw, h, h * 0.65, true);
      }
      offsetLabel(p, label, mid, fs, -fs * 1.5, 0);
    }
    if (item.dot !== 0) p.circle(q.x, q.y, item.dot ?? fs * 0.17, 0, "black");
    offsetLabel(p, item.label, q, fs, 0, -fs);
  }
  for (const {orbit: o, item, p: q, center} of particles) {
    const right = orbitPoint(o, 0);
    p.path("M" + [right.x, right.y] + orbitArc(o, 0, 180) + orbitArc(o, 180, 180) + "Z");
    if (item.arrow) {
      const {angle, sweep, gap = fs * 0.56, headSize = fs * 0.48} = item.arrow;
      curvedArrow(p, o, angle + sweep, Math.sign(sweep), headSize, gap, sw, Math.abs(sweep));
    }
    if (item.dot !== 0) p.circle(q.x, q.y, item.dot ?? fs * 0.17, 0, "black");
    offsetLabel(p, item.label, q, fs, 0, -fs * 1.15);
    offsetLabel(p, item.trackLabel, center, fs, 0, -o.ry - fs);
  }
  if (t && travel) {
    const {a, b, mid} = travel;
    const h = Math.min(Math.abs(t.length), t.headSize ?? fs * 0.54);
    if (!t.shade) p.arrow(a, b, sw * 1.25, h, h * 0.74);
    else {
      const sign = Math.sign(t.length),
        x = b.x - sign * h;
      const fill: LinearGradient = {
        gradient: "linear",
        x1: sign > 0 ? 0 : 1,
        y1: 0,
        x2: sign > 0 ? 1 : 0,
        y2: 0,
        stops: [
          {offset: 0, color: "#cdcdcd"},
          {offset: 1, color: "black"},
        ],
      };
      p.path(
        "M" +
          [a.x, a.y - h * 0.36] +
          "H" +
          x +
          "v" +
          -h * 0.34 +
          "L" +
          [b.x, b.y] +
          "L" +
          [x, b.y + h * 0.7] +
          "v" +
          -h * 0.34 +
          "H" +
          a.x +
          "Z",
        0,
        fill,
      );
    }
    offsetLabel(p, t.label, mid, fs, 0, -fs * 0.72);
  }
  p.annotate(m.annotations);
  return p.group(m);
}
