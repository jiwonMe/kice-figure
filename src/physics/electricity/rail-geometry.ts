import type {RailCircuitMark, RailProbe} from "./rail-types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {between, offsetPoint} from "../../graphics/diagram-vector.js";
import {polyline, projectedArc, xy, ellipsePath} from "../../graphics/projected.js";
import {resistorBends} from "../../circuits/circuit-geometry.js";

export function railLayout(m: RailCircuitMark) {
  const {track: t, step: s, gap, rods, resistor: r} = m,
    fs = m.fontSize ?? 26;
  if (!(gap > 0) || (s && !(s.at > 0 && s.at < 1 && s.gap > 0))) throw new RangeError("Invalid rail gap or step");
  if (!rods.length || new Set(rods.map((q) => q.id)).size !== rods.length)
    throw Error("A rail needs uniquely named rods");
  if (t.kind === "radial" && !(t.innerRadius > 0 && t.sweep > 0 && t.sweep < 360))
    throw new RangeError("Invalid radial track");
  if (t.kind === "linear" && !(t.length > 0)) throw new RangeError("Invalid linear track");
  const center = {x: 0, y: 0},
    radial = t.kind === "radial",
    inner = radial ? t.innerRadius : 0;
  const angle = (at: number) => (radial ? (t.start ?? 0) + t.sweep * at : 90);
  const spacing = (at: number) => (s && at >= s.at ? s.gap : gap);
  const point = (at: number, h: number) =>
    radial ? offsetPoint(center, angle(at), inner + h) : {x: t.length * at, y: -h};
  const arc = (c: Point, radius: number, start: number, sweep: number, connect = false) =>
    projectedArc((u, v) => ({x: c.x + u * radius, y: c.y - v * radius}), start, sweep, connect);
  const segment = (u: number, v: number, h: number) =>
    radial ? arc(center, inner + h, angle(u), (v - u) * t.sweep) : polyline(point(u, h), point(v, h));
  const upper = s
    ? segment(0, s.at, gap) +
      "L" +
      xy(point(s.at, s.gap)) +
      (radial ? arc(center, inner + s.gap, angle(s.at), (1 - s.at) * t.sweep, true) : "L" + xy(point(1, s.gap)))
    : segment(0, 1, gap);
  const probe = (p: RailProbe | undefined, a: Point, b: Point) => (p ? {...between(a, b, p.at), spec: p} : undefined);
  const square = (c: Point, bearing: number, side: number, size: number) => {
    const a = offsetPoint(c, bearing, side * size),
      b = offsetPoint(c, bearing - 90, size);
    return polyline(a, offsetPoint(a, bearing - 90, size), b);
  };
  const step =
    s &&
    (() => {
      const a = point(s.at, gap),
        b = point(s.at, s.gap);
      return {
        a,
        b,
        mid: between(a, b),
        probe: probe(s.probe, a, b),
        square: s.square ? square(b, angle(s.at), -Math.sign(s.gap - gap), s.square) : undefined,
      };
    })();
  const resistor =
    r &&
    (() => {
      const max = radial ? gap : t.length,
        length = Math.min(max, r.length);
      const at = radial ? 0 : Math.max(length / 2, Math.min(max - length / 2, (r.at ?? s?.at ?? 0.5) * max)) / max;
      const a = radial ? angle(0) : 0;
      const mid = offsetPoint(point(at, radial ? gap / 2 : 0), a - 90, r.offset ?? (radial ? fs * 0.87 : 0));
      const axis = (x: number, y: number) => offsetPoint(offsetPoint(mid, a, x), a - 90, y);
      const start = axis(-length / 2, 0),
        end = axis(length / 2, 0);
      const d = polyline(start, ...resistorBends(axis, length, r.amplitude ?? fs * 0.28, r.turns ?? 3), end);
      const lead = (x: number) => (radial ? point(0, x + gap / 2) : point(at + x / max, 0));
      const left = lead(-length / 2),
        right = lead(length / 2);
      const leads = radial
        ? polyline(point(0, 0), axis(-gap / 2, 0), start) + polyline(end, axis(gap / 2, 0), point(0, gap))
        : polyline(point(0, 0), left, start) + polyline(end, right, point(1, 0));
      return {mid, d, at, length, leads, angle: a, spec: r};
    })();
  const lower = !radial && resistor ? resistor.leads : segment(0, 1, 0);
  const measures = (m.measures ?? []).map((spec) => {
    const a = point(spec.at, 0),
      b = point(spec.at, spacing(spec.at));
    return {a, b, mid: between(a, b), length: spacing(spec.at), angle: angle(spec.at), spec};
  });
  const bars = rods.map((spec) => {
    const {at, probe: p, velocity: v, square: sq, turn: u, angle: sector} = spec;
    if (!(at >= 0 && at <= 1)) throw new RangeError("A rod must lie on its track");
    const a = angle(at),
      h = spacing(at),
      extra = spec.overhang ?? fs * 0.36;
    const lo = point(at, 0),
      hi = point(at, h),
      start = radial ? center : point(at, -extra),
      end = point(at, h + extra);
    const label = between(radial ? lo : start, end, spec.labelAt ?? 1),
      mid = between(lo, hi);
    const side = (c: Point, x: number) => offsetPoint(c, a - 90, x);
    const radius = (spec.thickness ?? fs * 0.24) / 2;
    const top = (x: number, y: number) => offsetPoint(side(end, x * radius), a, y * radius * 0.42);
    const body =
      polyline(side(end, -radius), side(start, -radius)) +
      projectedArc((x, y) => offsetPoint(side(start, x * radius), a, y * radius * 0.42), 180, 180, true) +
      "L" +
      xy(side(end, radius)) +
      "Z";
    const cap = ellipsePath(top);
    const velocity =
      v &&
      (() => {
        const dir = (radial ? a + 90 : 0) + (v.reverse ? 180 : 0),
          gap = v.gap ?? fs * 0.4;
        const start = offsetPoint(mid, dir, gap),
          end = offsetPoint(start, dir, v.length);
        return {start, end, mid: between(start, end), dir, gap, spec: v};
      })();
    const turn =
      u &&
      (() => {
        const c = between(start, end, u.at ?? 0.8),
          startAngle = a + u.start;
        const pos = (t: number) => offsetPoint(c, startAngle + t * u.sweep, u.radius);
        return {c, startAngle, mid: pos(0.5), end: pos(1), d: arc(c, u.radius, startAngle, u.sweep), spec: u};
      })();
    const sweep = radial ? at * t.sweep : 0;
    const indicator =
      sector && radial
        ? {
            d: sweep ? arc(center, sector.radius, angle(0), sweep) : "",
            mid: offsetPoint(center, angle(0) + sweep / 2, sector.radius),
            spec: sector,
          }
        : undefined;
    const corners = sq ? [square(side(hi, radius), a, -1, sq)] : [];
    if (sq && !spec.upperOnly) corners.push(square(side(lo, radius), a, 1, sq));
    return {
      start,
      end,
      mid,
      lo,
      hi,
      label,
      body,
      cap,
      thickness: 2 * radius,
      bearing: a,
      spec,
      probe: probe(p, lo, hi),
      turn,
      indicator,
      velocity,
      corners,
    };
  });
  return {fs, angle, point, spacing, segment, upper, lower, step, measures, resistor, bars, inner, radial};
}
