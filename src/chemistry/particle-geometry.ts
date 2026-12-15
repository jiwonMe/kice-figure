import type {ParticleAnchor, ParticleSceneMark, ParticleFrame} from "./particle-types.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
import {polygon, ellipse} from "../graphics/projected.js";
import {rippleGeometry} from "../drawing/ripple.js";

export function particleFrame(q: ParticleFrame) {
  const w = q.width / 2,
    h = q.height / 2,
    oval = q.shape === "ellipse",
    skew = oval ? 0 : (q.skew ?? 0) / 2;
  const at = (u: number, v: number) => ({x: q.x + u * w - v * skew, y: q.y + v * h});
  const d = oval ? ellipse(q, w, h) : polygon(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
  return {q, at, w, h, skew, oval, d};
}
const origin = {x: 0, y: 0};
export function particleLayout(m: ParticleSceneMark) {
  const fs = m.fontSize ?? 22,
    sw = m.strokeWidth ?? 1.25;
  const styles = new Map(m.species.map((t) => [t.id, t]));
  const frames = (m.frames ?? []).map(particleFrame);
  const byFrame = new Map(frames.map((t) => [t.q.id, t]));
  if (styles.size !== m.species.length || byFrame.size !== frames.length)
    throw Error("Particle style and frame IDs must be unique");
  const particles = m.particles.map((q, i) => {
    const style = styles.get(q.species);
    if (!style) throw Error("Unknown particle species " + q.species);
    const frame = q.frame ? byFrame.get(q.frame) : undefined;
    if (q.frame && !frame) throw Error("Unknown particle frame " + q.frame);
    const pos = frame?.q ?? origin;
    const r = q.radius ?? style.radius,
      angle = q.angle ?? 0,
      x = q.x + pos.x,
      y = q.y + pos.y;
    const shape = style.shape ?? "circle";
    const at = (u: number, v: number) => ({x: x + u * r, y: y + v * r});
    const d =
      shape === "square"
        ? polygon(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1))
        : shape === "triangle"
          ? polygon(at(0, -1), at(1, 1), at(-1, 1))
          : shape === "star"
            ? polygon(...Array.from({length: 16}, (_, j) => offsetPoint({x, y}, j * 22.5, j % 2 ? r * 0.46 : r)))
            : ellipse({x, y}, r, r);
    const satellite = style.orbit && offsetPoint({x, y}, angle, style.orbit.radius);
    const trail = q.trail && offsetPoint({x, y}, angle, r + (q.trail.gap ?? r * 0.46) + q.trail.length);
    return {q, i, x, y, r, style, angle, frame, d, satellite, trail, shape};
  });
  const nodes = new Map(particles.map((t) => [t.q.id, t]));
  if (nodes.size !== particles.length) throw Error("Particle IDs must be unique");
  const resolve = (a: ParticleAnchor) => {
    if (typeof a !== "string") {
      if (!a.frame) return a;
      const frame = byFrame.get(a.frame);
      if (!frame) throw Error("Unknown guide frame " + a.frame);
      return {x: a.x + frame.q.x, y: a.y + frame.q.y};
    }
    const t = nodes.get(a);
    if (!t) throw Error("Unknown particle ID " + a);
    return {x: t.x, y: t.y};
  };
  const guides = (m.guides ?? []).map((guide, i) => {
    const start = resolve(guide.from),
      end = resolve(guide.to);
    const angle = directionOf(start, end),
      len = Math.hypot(start.x - end.x, start.y - end.y);
    const radius = (a: ParticleAnchor) => (guide.surface && typeof a === "string" ? nodes.get(a)!.r : 0);
    const dim = guide.kind === "dimension";
    const left = dim ? 0 : (guide.startGap ?? 0) + radius(guide.from),
      right = dim ? 0 : (guide.endGap ?? 0) + radius(guide.to);
    const k = left + right > len ? len / (left + right) : 1;
    const a = left ? offsetPoint(start, angle, left * k) : start,
      b = right ? offsetPoint(end, angle, -right * k) : end;
    const head = guide.kind === "arrow" ? (guide.headSize ?? fs * 0.43) : 0;
    const wave =
      guide.wave && (!guide.kind || guide.kind === "line" || guide.kind === "arrow") && left + right < len
        ? rippleGeometry(a, b, angle, head, guide.wave)
        : undefined;
    const gap = len - left - right;
    const ink = guide.dots;
    const count =
      !ink || gap < 2 * ink.radius
        ? 0
        : Math.min(128, Math.max(1, ink.count ?? Math.round(gap / (ink.spacing ?? ink.radius * 4))));
    const dots =
      ink && !wave && (!guide.kind || guide.kind === "line")
        ? {
            tag: between(a, b),
            points: Array.from({length: count}, (_, i) => between(a, b, (i + 0.5) / count)),
            radius: ink.radius,
          }
        : undefined;
    return {i, guide, a, b, angle, wave, head, dots, originA: start, originB: end};
  });
  return {fs, sw, frames, particles, guides, resolve, nodes};
}
