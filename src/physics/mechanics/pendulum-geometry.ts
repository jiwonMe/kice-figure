import type {PendulumMark} from "./pendulum-types.js";
import {between, offsetPoint} from "../../graphics/diagram-vector.js";
import {polyline, projectedArc, xy} from "../../graphics/projected.js";

export function swingPoint(length: number, degrees: number) {
  return offsetPoint({x: 0, y: 0}, degrees - 90, length);
}
export function swingArc(radius: number, start: number, sweep: number) {
  if (Math.abs(sweep) <= 1e-9) return "";
  return projectedArc((x, y) => ({x: x * radius, y: -y * radius}), start - 90, sweep);
}
export function pendulumLayout(m: PendulumMark) {
  const {length: l, arc: a, vertical: v} = m,
    origin = {x: 0, y: 0},
    fs = m.fontSize ?? 26;
  if (!(l > 0 && m.radius > 0)) throw new RangeError("A pendulum needs a positive length and radius");
  const positions = m.positions.map((spec) => {
    const {angle: t, angleMark: mark, measure: d} = spec;
    const bob = swingPoint(l, t),
      r = spec.radius ?? m.radius;
    const half = between(origin, bob),
      normal = t < 0 ? t - 180 : t;
    const measure =
      d &&
      (() => {
        const mid = offsetPoint(half, normal, d.bend);
        const control = offsetPoint(half, normal, 2 * d.bend);
        return {spec: d, mid, normal, d: "M0,0Q" + xy(control) + " " + xy(bob)};
      })();
    const indicator =
      mark && Math.abs(t) > 1e-8
        ? {
            spec: mark,
            mid: swingPoint(mark.radius, t / 2),
            d: swingArc(mark.radius, 0, t),
          }
        : undefined;
    return {spec, bob, r, half, measure, indicator, rope: polyline(origin, bob)};
  });
  const byId = new Map(positions.map((q) => [q.spec.id, q]));
  if (!positions.length || byId.size !== positions.length) throw Error("A pendulum needs unique position ids");
  function position(id: string) {
    const entry = byId.get(id);
    if (!entry) throw Error("Missing pendulum position " + id);
    return entry;
  }
  const arc =
    a &&
    (() => {
      const u = position(a.from).spec.angle,
        v = position(a.to).spec.angle;
      const first = a.trimStart ?? 0,
        last = a.trimEnd ?? 0;
      const start = u + first * (v - u),
        end = v - last * (v - u),
        sweep = end - start;
      const radius = l + (a.offset ?? 0);
      if (!(first + last < 1 && radius > 0) || a.from === a.to)
        throw Error("A pendulum arc needs a positive radius and distinct endpoints");
      return {
        spec: a,
        start,
        end,
        radius,
        sweep,
        mid: swingPoint(radius, (start + end) / 2),
        tip: swingPoint(radius, end),
        d: swingArc(radius, start, sweep),
      };
    })();
  const vertical =
    v &&
    (() => {
      const w = v.square ?? 0;
      return {spec: v, tip: {x: 0, y: v.length ?? l}, square: w ? "M0," + Math.abs(w) + "h" + w + "V0" : undefined};
    })();
  const heights = (m.heights ?? []).map((spec) => {
    const from = position(spec.from).bob,
      to = typeof spec.to === "number" ? {x: spec.x, y: spec.to} : position(spec.to).bob;
    const x = spec.x,
      a = {x, y: from.y},
      b = {x, y: to.y};
    return {spec, from, to, a, b, mid: between(a, b), length: Math.abs(from.y - to.y)};
  });
  return {origin, positions, position, fs, vertical, arc, heights};
}
