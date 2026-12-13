import {seeded} from "../graphics/seeded.js";
import {rad} from "../earth/orbit-geometry.js";
import {offsetPoint} from "../graphics/diagram-vector.js";
import {ellipsePath} from "../graphics/projected.js";
import type {PointCloudMark, CloudLayer, CloudSample} from "./cloud-types.js";

/** Stable across redraws. Growing the population never resamples the existing points. */
export function cloudSamples(q: CloudLayer): CloudSample[] {
  if (q.samples) return q.samples;
  const rnd = seeded(q.seed ?? 1);
  const result: CloudSample[] = [];
  const spread = q.spread ?? 0.255;
  if (!(spread > 0 && spread <= 1)) throw Error("Cloud spread must be in (0,1]");
  const cutoff = -Math.expm1(-0.5 / (spread * spread));
  for (let i = 0; i < (q.count ?? 2400); i++) {
    const a = rnd() * Math.PI * 2,
      u = rnd();
    if (q.profile === "central") {
      // Project a centrally concentrated spherical cloud onto the drawing plane.
      const radius = -0.5 * spread * Math.log(u * rnd() * rnd());
      const projected = radius * Math.sqrt(1 - (2 * rnd() - 1) ** 2);
      if (projected > 1) {
        i--;
        continue;
      }
      result.push([projected * Math.cos(a), projected * Math.sin(a)]);
      continue;
    }
    const r = spread * Math.sqrt(-2 * Math.log1p(-u * cutoff));
    const t = q.profile === "ring" ? Math.sqrt(1 - (1 - u) * spread) : q.profile === "uniform" ? Math.sqrt(u) : r;
    const x = t * Math.cos(a),
      y = t * Math.sin(a);
    result.push(q.profile === "pair" ? [0.48 * x + 0.52 * (i % 2 === 0 ? 1 : -1), y] : [x, y]);
  }
  return result;
}
export function cloudFrame(q: CloudLayer) {
  const angle = q.angle ?? 0,
    theta = angle * rad,
    c = Math.cos(theta),
    s = Math.sin(theta);
  const at = (x: number, y: number) => ({x: q.x + c * x * q.rx + s * y * q.ry, y: q.y - s * x * q.rx + c * y * q.ry});
  const project = (dx: number, dy: number) => ({x: c * dx - s * dy, y: s * dx + c * dy});
  const d = ellipsePath(at),
    w = Math.hypot(c * q.rx, s * q.ry),
    h = Math.hypot(s * q.rx, c * q.ry);
  return {q, angle, at, project, d, w, h, label: at(0, 1), count: q.samples?.length ?? q.count ?? 2400};
}
export function cloudLayout(m: PointCloudMark) {
  const fs = m.fontSize ?? 23,
    sw = m.strokeWidth ?? 1.35,
    dot = m.dot ?? 0.91;
  const layers = m.layers.map(cloudFrame);
  const axes = (m.axes ?? []).map((q, i) => {
    const a = offsetPoint({x: 0, y: 0}, q.angle, -(q.back ?? 0));
    const b = offsetPoint({x: 0, y: 0}, q.angle, q.length);
    return {q, i, a, b, head: q.headSize ?? fs * 0.6, normal: offsetPoint({x: 0, y: 0}, q.angle - 90, fs * 0.55)};
  });
  const bottom = Math.max(...layers.map((g) => g.q.y + g.h), ...axes.map((g) => Math.max(g.a.y, g.b.y)));
  return {fs, sw, dot, layers, axes, caption: {x: 0, y: bottom}};
}
