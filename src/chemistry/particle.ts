import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {diagramGuide} from "../graphics/diagram-guides.js";
import {polygon} from "../graphics/projected.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import {particleLayout} from "./particle-geometry.js";
import type {ParticleSceneMark} from "./particle-types.js";
import type {RadialGradient} from "vega";

export function particleScene(m: ParticleSceneMark) {
  const {fs, sw, frames, particles, guides} = particleLayout(m),
    p = new DiagramPainter(sw);
  for (const {q, d} of frames) p.path(d, q.strokeWidth ?? sw, q.fill, "black", undefined, q.dash);
  function drawTracks(front: boolean) {
    for (const {guide: g, a, b, wave, head, dots} of guides) {
      if ((g.foreground ?? g.kind === "dimension") !== front) continue;
      if (dots) {
        for (const point of dots.points) {
          p.circle(point.x, point.y, dots.radius, 0, g.stroke ?? "black");
        }
        if (g.label)
          p.label(g, "label", () =>
            offsetLabel(p, {text: g.label!, dx: g.dx, dy: g.dy, fontSize: g.fontSize}, dots.tag, fs),
          );
        continue;
      }
      if (!wave) {
        diagramGuide(p, g, a, b, fs);
        continue;
      }
      p.path(wave.path, g.strokeWidth ?? sw, undefined, g.stroke, "round", g.dash);
      if (head) p.arrow(wave.base, b, 0, head, head * 0.7, false, g.stroke);
      if (g.label)
        p.label(g, "label", () =>
          offsetLabel(p, {text: g.label!, dx: g.dx, dy: g.dy, fontSize: g.fontSize}, wave.mid, fs),
        );
    }
  }
  drawTracks(false);
  let mask: {frame: string; marks: typeof p.marks} | undefined;
  for (const t of particles) {
    const start = p.marks.length;
    const {x, y, q, r, d, shape, style: s, satellite} = t;
    const stroke = s.stroke ?? "black",
      w = s.strokeWidth ?? (shape === "point" ? 0 : sw);
    const base = s.fill ?? (shape === "point" ? "black" : "white");
    const fill: RadialGradient | string = s.highlight
      ? {
          gradient: "radial",
          x1: 0.43,
          y1: 0.42,
          r1: 0,
          x2: 0.5,
          y2: 0.5,
          r2: 0.55,
          stops: [
            {offset: 0, color: s.highlight},
            {offset: 1, color: base},
          ],
        }
      : base;
    if (s.orbit && satellite) {
      p.circle(x, y, s.orbit.radius, s.orbit.strokeWidth ?? w, undefined, stroke);
      p.circle(satellite.x, satellite.y, s.orbit.dot, w, "#999", stroke);
    }
    if (q.trail?.soft && t.trail) {
      const a = offsetPoint(t, t.angle, r + (q.trail.gap ?? r * 0.46));
      const tip = t.trail,
        half = (q.trail.strokeWidth ?? r * 2) * 0.5;
      const wedge = polygon(
        offsetPoint(a, t.angle + 90, half),
        offsetPoint(tip, t.angle + 90, half * 0.36),
        offsetPoint(tip, t.angle - 90, half * 0.36),
        offsetPoint(a, t.angle - 90, half),
      );
      const start = (v: number) => (v < 0 ? 1 : v > 0 ? 0 : 0.5);
      const x1 = start(tip.x - a.x),
        y1 = start(tip.y - a.y);
      p.path(wedge, 0, {
        gradient: "linear",
        x1,
        y1,
        x2: 1 - x1,
        y2: 1 - y1,
        stops: [
          {offset: 0, color: "#c9c9c9"},
          {offset: 1, color: "white"},
        ],
      });
    } else if (q.trail && t.trail)
      for (const side of [-1, 0, 1]) {
        const tip = offsetPoint(t.trail, t.angle + 90, side * r * 0.48);
        const a = offsetPoint(tip, t.angle, -q.trail.length * (side ? 0.84 : 1));
        p.line(a.x, a.y, tip.x, tip.y, q.trail.strokeWidth ?? 0.76, stroke);
      }
    if (shape === "circle" || shape === "positive" || shape === "negative" || shape === "point")
      p.circle(x, y, r, w, fill, stroke);
    else p.path(d, w, fill, stroke);
    if (shape === "positive" || shape === "negative") {
      const u = r * 0.65,
        line = s.signWidth ?? Math.max(0.5, r * 0.18);
      p.line(x - u, y, x + u, y, line, stroke);
      if (shape === "positive") p.line(x, y - u, x, y + u, line, stroke);
    }
    if (s.centerDot) p.circle(x, y, s.centerDot, 0, stroke);
    if (t.frame?.q.clip) {
      const body = p.marks.splice(start);
      if (mask?.frame === t.frame.q.id) mask.marks.push(...body);
      else {
        mask = {frame: t.frame.q.id, marks: body};
        p.marks.push({type: "group", clip: {path: {signal: JSON.stringify(t.frame.d)}}, marks: body});
      }
    } else mask = undefined;
  }
  drawTracks(true);
  for (const {guide, dots} of guides)
    if (dots && guide.dots?.tag) offsetLabel(p, guide.dots.tag, dots.tag, fs, fs * 2, -fs * 2, 0);
  for (const {q, at} of frames) {
    offsetLabel(p, q.label, q, fs);
    offsetLabel(p, q.caption, at(0, 1), fs, 0, fs * 0.94);
  }
  for (const q of particles) offsetLabel(p, q.q.label, q, fs, 0, q.r + fs * 0.78);
  p.annotate(m.annotations);
  return p.group(m);
}
