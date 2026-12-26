import type {Chromosome, ChromosomeArm, ChromosomeSetMark} from "./chromosome-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {directedCurve} from "../drawing/directed-curve.js";
import {delta} from "../graphics/geometry-clip.js";
import {cubicSegment} from "../graphics/cubic.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
import {projectedArc, ellipsePath, polyline, xy} from "../graphics/projected.js";
import {rad} from "../earth/orbit-geometry.js";

const local = (o: Point, a: number) => (x: number, y: number) => offsetPoint(offsetPoint(o, a, x), a - 90, y);

function armLayout(q: Extract<Chromosome, {kind: "arms"}>, arm: ChromosomeArm) {
  const length = Math.hypot(arm.x, arm.y);
  if (!(length > 0)) throw new RangeError("A chromosome arm must have length");
  const tip = local(q, q.angle ?? 0)(arm.x, arm.y);
  const angle = directionOf(q, tip),
    bend = arm.bend ?? 0;
  const normal = angle + 90;
  const neck = ((q.neck ?? 0.32) * (arm.width ?? q.width)) / 2,
    r = (arm.width ?? q.width) / 2;
  const control = (t: number) => offsetPoint(between(q, tip, t), normal, (bend * 4) / 3);
  const c = control(1 / 3),
    d = control(2 / 3);
  const startAngle = directionOf(q, c),
    endAngle = directionOf(d, tip);
  const curve = cubicSegment({...q, out: {x: c.x - q.x, y: c.y - q.y}}, {...tip, in: {x: d.x - tip.x, y: d.y - tip.y}});
  const edge = (sign: number) => {
    const shift = (v: Point, a: number, h: number) => offsetPoint(v, a + 90, sign * h);
    const a = shift(q, startAngle, neck),
      b = shift(tip, endAngle, r);
    const p = shift(c, startAngle, neck),
      s = shift(d, endAngle, r);
    return cubicSegment({...a, out: {x: p.x - a.x, y: p.y - a.y}}, {...b, in: {x: s.x - b.x, y: s.y - b.y}});
  };
  const left = edge(1),
    right = edge(-1);
  const end = local(tip, endAngle);
  const outline =
    "M" +
    xy(left.a) +
    left.command +
    projectedArc((x, y) => end(r * x, -r * y), 90, -180, true) +
    "C" +
    [right.d, right.c, right.a].map(xy).join(" ") +
    "Z";
  const band =
    arm.band &&
    (() => {
      const {at, width = q.width * 0.44} = arm.band!;
      const half = width / (2 * length),
        a = Math.max(0, at - half),
        b = Math.min(1, at + half);
      const path = polyline(left.at(a), left.at(b), right.at(b), right.at(a)) + "Z";
      return {spec: arm.band!, path, pos: curve.at(at), angle: curve.angle(at)};
    })();
  return {spec: arm, tip, length, angle, normal, bend, curve, mid: curve.at(0.5), outline, band, r};
}

export function chromosomeFrame(q: Chromosome, fs: number) {
  const {x, y, angle = 0, width: w} = q,
    at = local(q, angle),
    r = w / 2;
  const center = {x, y},
    radius = q.centerRadius ?? w * 0.36;
  const common = {center, radius, angle, at};
  if (q.kind === "arms") {
    const arms = q.arms.map((a) => armLayout(q, a));
    if (!arms.length || arms.length > 4) throw Error("A chromosome needs one to four arms");
    const extent = Math.max(...arms.map((a) => a.length + a.r));
    const outline = arms.map((a) => a.outline).join("");
    return {...common, kind: q.kind, spec: q, arms, extent, outline} as const;
  }
  if (Math.min(q.upper, q.lower) <= radius) throw RangeError("Both chromosome arms must extend beyond the centromere");
  if (q.separation < 0) throw new RangeError("Chromatid separation cannot be negative");
  const half = q.separation / 2;
  const capsule = (x: number, from: number, to: number) => {
    const r = Math.min(w / 2, (to - from) / 2);
    const corner = (y: number, start: number) => projectedArc((a, b) => at(x + a * r, y - b * r), start, -180, true);
    return (
      "M" + xy(at(x - r, from + r)) + corner(from + r, 180) + "L" + xy(at(x + r, to - r)) + corner(to - r, 0) + "Z"
    );
  };
  const offsets = half === 0 ? [0] : [-half, half];
  const rods = offsets.map((dx) => {
    const ends = capsule(dx, -q.upper, -radius) + capsule(dx, radius, q.lower);
    return {center: at(dx, 0), ends};
  });
  // Intersect a capsule with the half plane beyond the crossover. Keep the
  // true rounded contour even while a locus is dragged through a curved end.
  const terminal = (x: number, y: number) => {
    const sign = Math.sign(y), end = sign < 0 ? q.upper : q.lower;
    const cut = Math.max(radius, Math.abs(y));
    if (!sign || cut >= end) return "";
    const cr = Math.min(r, (end - radius) / 2);
    const near = radius + cr, far = end - cr;
    const arc = (center: number, start: number, sweep: number) =>
      projectedArc((u, v) => at(x + cr * u, sign * (center + cr * v)), start, sweep, true);
    const theta = (d: number) => Math.asin(Math.min(1, Math.max(-1, d / cr))) / rad;
    if (cut > far) {
      const a = theta(cut - far);
      return "M" + xy(at(x + cr * Math.cos(a * rad), sign * cut)) + arc(far, a, 180 - 2 * a) + "Z";
    }
    const a = theta(Math.min(0, cut - near));
    let path = "M" + xy(at(x + cr * Math.cos(a * rad), sign * cut));
    if (a < 0) path += arc(near, a, -a);
    path += "L" + xy(at(x + cr, sign * far)) + arc(far, 0, 180);
    path += "L" + xy(at(x - cr, sign * Math.max(near, cut)));
    if (a < 0) path += arc(near, 180, -a);
    return path + "Z";
  };
  const loci = (q.loci ?? []).map((spec) => {
    const y = spec.at * (spec.at < 0 ? q.upper : q.lower);
    const targets = ([-1, 1] as const).map((sign) => {
      const pos = at(sign * half, y),
        label = sign === 1 ? spec.right : spec.left;
      const dx = sign * ((label?.circle ?? fs * 0.36) + r + fs * 0.18);
      return {sign, pos, label, dx, line: polyline(at(sign * half - r, y), at(sign * half + r, y))};
    });
    const tip = spec.tipFill ? offsets.map((x) => terminal(x, y)).join("") : "";
    return {spec, targets, y, mid: at(0, y), tip};
  });
  const outline = rods.map((r) => r.ends).join("");
  return {...common, kind: q.kind, spec: q, rods, loci, half, outline, extent: Math.max(q.upper, q.lower)} as const;
}

export function chromosomeLayout(m: ChromosomeSetMark) {
  const {cell: c, spindle: s} = m,
    fs = m.fontSize ?? 26,
    origin = {x: 0, y: 0};
  const items = m.chromosomes.map((q) => chromosomeFrame(q, fs));
  if (!items.length || new Set(m.chromosomes.map((q) => q.id)).size !== items.length)
    throw Error("Chromosome ids must be unique");
  const cell =
    c &&
    (() => {
      const {rx, ry = rx, angle = 0} = c,
        at = local(origin, angle);
      const end = (t: number) => at(rx * Math.cos(t * rad), -ry * Math.sin(t * rad));
      const tension = c.tension ?? 0.5522847498307936;
      const diag = 0.5 + 0.375 * tension;
      return {
        spec: c,
        d: ellipsePath((x, y) => at(rx * x, ry * y), tension),
        end,
        rx,
        ry,
        angle,
        tension,
        corner: at(diag * rx, -diag * ry),
      };
    })();
  const poles = s
    ? (function () {
        const curvature = s.curvature ?? 0.53;
        const angle = directionOf(s.left, s.right);
        return (["left", "right"] as const).map((key) => {
          const spec = s[key],
            sign = key === "left" ? 1 : -1;
          const fibers = items.flatMap(({center, spec: q}, i) => {
            if (q.fibers !== key && q.fibers !== "both") return [];
            const along = (center.x - spec.x) * Math.cos(angle * rad) - (center.y - spec.y) * Math.sin(angle * rad);
            const projection = offsetPoint(spec, angle, along);
            const span = Math.abs(
              (center.x - projection.x) * Math.sin(angle * rad) + (center.y - projection.y) * Math.cos(angle * rad),
            );
            // Near the pole, long fibers fan out almost perpendicular to the spindle.
            // Short central fibers leave the pole at a shallower angle.
            const fan = Math.min(0.88, span / Math.max(1, Math.abs(along)));
            const a = offsetPoint(between(spec, center, 0.64), angle, -along * (0.32 + 0.39 * fan));
            const b = offsetPoint(center, angle, -along * curvature);
            const custom = q.strands?.[key];
            const line = directedCurve(
              {
                id: q.id,
                from: key,
                to: q.id,
                arrow: false,
                out: custom?.out ?? delta(a, spec),
                in: custom?.in ?? delta(b, center),
              },
              spec,
              center,
              fs,
            );
            return [{i, line}];
          });
          return {key, spec, fibers, size: spec.size ?? fs * 0.46, angle: angle + (sign < 0 ? 180 : 0)};
        });
      })()
    : [];
  return {fs, items, poles, cell};
}
