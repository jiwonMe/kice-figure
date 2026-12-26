import { t as tr } from "../../i18n/index.js";
import type {Vec} from "../types.js";
import type {Relation} from "./spec.js";
import {relationError} from "./spec.js";

export type Rail = {center: Vec; radius: number} | {center: Vec; axis: Vec; ray: boolean};
export type Positions = Map<string, Vec>;
const add = (a: Vec, b: Vec, k = 1) => ({x: a.x + b.x * k, y: a.y + b.y * k});
const sub = (a: Vec, b: Vec) => add(a, b, -1);
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
const cross = (a: Vec, b: Vec) => a.x * b.y - a.y * b.x;
const normal = (v: Vec) => ({x: -v.y, y: v.x});
const len = (a: Vec) => Math.hypot(a.x, a.y);
const unit = (a: Vec) => ({x: a.x / len(a), y: a.y / len(a)});
const eps = 1e-9;
const angle = (a: Vec, v: Vec, b: Vec) => {
  const u = sub(a, v),
    w = sub(b, v);
  if (len(u) < eps || len(w) < eps) return NaN;
  return Math.atan2(Math.abs(cross(u, w)), dot(u, w));
};

export function residual(r: Relation, points: Positions) {
  const [a, b, c, d, e, f] = r.ids.map((id) => points.get(id)!);
  if (r.kind === "FixedAngle") return angle(a, b, c) - r.value;
  if (r.kind === "EqualAngle") return angle(a, b, c) - angle(d, e, f);
  const u = sub(b, a),
    v = sub(d, c);
  if (Math.min(len(u), len(v)) < eps) return NaN;
  if (r.kind === "EqualLength" || r.kind === "RatioLength") return len(u) - r.value * len(v);
  return (r.kind === "ParallelConstraint" ? cross(u, v) : dot(u, v)) / (len(u) * len(v));
}

/** Each equation with one unknown endpoint defines an exact circle,
 * straight line or ray. Choose the existing side of an unoriented angle. */
export function rail(r: Relation, points: Positions): Rail {
  const list = r.ids.map((id) => points.get(id)!);
  const end = r.end!;
  const direction = (v: Vec) => {
    if (len(v) < eps) relationError(r.row, tr('기준이 되는 두 점이 겹칩니다.'));
    return unit(v);
  };
  if (r.kind === "FixedAngle" || r.kind === "EqualAngle") {
    const i = end < 3 ? 0 : 3,
      other = 3 - i;
    const center = list[i + 1];
    const value = r.kind === "FixedAngle" ? r.value : angle(list[other], list[other + 1], list[other + 2]);
    if (!Number.isFinite(value)) relationError(r.row, tr('기준각의 두 점이 겹칩니다.'));
    const u = direction(sub(list[2 * i + 2 - end], center));
    const sign = cross(u, sub(list[end], center)) < 0 ? -1 : 1;
    const co = Math.cos(value),
      si = Math.sin(value) * sign;
    return {center, axis: {x: co * u.x - si * u.y, y: si * u.x + co * u.y}, ray: true};
  }
  const other = end < 2 ? 2 : 0;
  const v = sub(list[other + 1], list[other]),
    center = list[end ^ 1];
  const d = direction(v);
  if (r.kind === "EqualLength" || r.kind === "RatioLength") {
    const radius = len(v) * (end < 2 ? r.value : 1 / r.value);
    if (!Number.isFinite(radius) || radius < eps) relationError(r.row, tr('길이가 너무 작거나 큽니다.'));
    return {center, radius};
  }
  return {center, axis: r.kind === "ParallelConstraint" ? d : normal(d), ray: false};
}

export function parameter(track: Rail, p: Vec) {
  const v = sub(p, track.center);
  if ("radius" in track) return (Math.atan2(v.y, v.x) * 180) / Math.PI;
  return dot(v, track.axis);
}
export function place(track: Rail, value: number): Vec {
  if ("radius" in track) {
    const t = (value * Math.PI) / 180;
    return add(track.center, {x: Math.cos(t), y: Math.sin(t)}, track.radius);
  }
  return add(track.center, track.axis, value);
}
function project(p: Vec, t: Rail) {
  const value = parameter(t, p);
  if ("radius" in t) return place(t, value);
  // A line has no defined orientation at length zero. Retain the original
  // size if an anchor rotates through a right angle in a single update.
  const distance = len(sub(p, t.center));
  return place(t, (t.ray ? value <= eps : Math.abs(value) <= eps) ? distance : value);
}
function intersections(a: Rail, b: Rail): Vec[] {
  const v = sub(b.center, a.center);
  if ("radius" in a && "radius" in b) {
    const d = len(v);
    if (d < eps) return [];
    const x = (d * d + a.radius * a.radius - b.radius * b.radius) / (2 * d);
    const h = Math.sqrt(Math.max(0, a.radius * a.radius - x * x));
    const u = unit(v),
      p = add(a.center, u, x);
    return [add(p, normal(u), h), add(p, normal(u), -h)];
  }
  if ("axis" in a && "axis" in b) {
    const den = cross(a.axis, b.axis);
    return Math.abs(den) < eps ? [] : [place(a, cross(v, b.axis) / den)];
  }
  if ("axis" in a && "radius" in b) {
    const x = dot(v, a.axis);
    const h = Math.sqrt(Math.max(0, b.radius * b.radius - cross(v, a.axis) ** 2));
    return [place(a, x + h), place(a, x - h)];
  }
  return intersections(b, a);
}
export function nearest(p: Vec, tracks: Rail[]) {
  const trial = [p, ...tracks.map((t) => project(p, t))];
  for (const [i, t] of tracks.entries()) for (const u of tracks.slice(0, i)) trial.push(...intersections(t, u));
  return trial
    .filter((q) =>
      tracks.every((t) => {
        const d = sub(q, t.center);
        if (len(d) < eps) return false;
        if ("radius" in t) return Math.abs(len(d) - t.radius) <= Math.max(1, t.radius) * 1e-8;
        return (!t.ray || dot(d, t.axis) > eps) && Math.abs(cross(d, t.axis)) <= Math.max(1, len(d)) * 1e-8;
      }),
    )
    .sort((a, b) => len(sub(a, p)) - len(sub(b, p)))[0];
}
