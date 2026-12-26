import { t as tr } from "../../i18n/index.js";
import {arcRoute} from "../../graphics/routed-path.js";
import {between, directionOf, offsetPoint} from "../../graphics/diagram-vector.js";
import {signedTurn} from "../../charts/radial-geometry.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {TrajectoryArc, TrajectoryMark, TrajectoryPoint, TrajectorySymbol} from "./trajectory-types.js";

export const toTime = (t: number) => Math.min(1, Math.max(0, t));
export const timeValue = (t: number) => +toTime(t).toFixed(6);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Signed displacement of the midpoint along the normal to the chord. */
export function circularBend(a: Point, b: Point, sweep: number) {
  return (distance(a, b) * Math.tan((sweep * Math.PI) / 720)) / 2;
}
export function sweepFromBend(a: Point, b: Point, bend: number, step = 0) {
  const length = distance(a, b);
  if (length < 1e-7) return 0;
  const degrees = (720 / Math.PI) * Math.atan2(2 * bend, length);
  return Math.max(-359, Math.min(359, step ? Math.round(degrees / step) * step : +degrees.toFixed(4)));
}
function arcPeak(angle: number, sweep: number, a: Point, b: Point) {
  const full = 2 * Math.PI;
  const delta = ((((-Math.PI / 2 - angle) * Math.sign(sweep)) % full) + full) % full;
  if (delta >= Math.abs(sweep)) return a.y <= b.y ? 0 : 1;
  const t = delta / Math.abs(sweep);
  return t < 1e-8 ? 0 : 1 - t < 1e-8 ? 1 : t;
}
export function trajectoryArc(arc: TrajectoryArc) {
  const {start: a, end: b, mode} = arc,
    dx = b.x - a.x,
    dy = b.y - a.y;
  // Each endpoint tangent is (dx ± 4*sway, dy ∓ 4*rise). Constrain just
  // the requested components, keeping the remaining curvature editable.
  const half = between(a, b);
  const bend = mode === "circular" ? circularBend(a, b, arc.sweep ?? 180) : 0;
  const route = mode === "circular" ? arcRoute(a, b, bend) : undefined;
  const circle = route?.circle;
  const mid = route?.point(route.length / 2);
  const fixedRise = mid
    ? half.y - mid.y
    : mode === "straight"
      ? 0
      : mode === "levelStart" || mode === "levelToVertical"
        ? dy / 4
        : mode === "levelEnd" || mode === "verticalToLevel"
          ? -dy / 4
          : undefined;
  const fixedSway = mid
    ? mid.x - half.x
    : mode === "straight"
      ? 0
      : mode === "verticalStart" || mode === "verticalToLevel"
        ? -dx / 4
        : mode === "verticalEnd" || mode === "levelToVertical"
          ? dx / 4
          : undefined;
  const rise = fixedRise ?? arc.rise;
  const sway = fixedSway ?? arc.sway ?? 0;
  const middle = {x: half.x + sway, y: half.y - rise};
  const control = {x: half.x + 2 * sway, y: half.y - 2 * rise};
  const path = route?.path(0, route.length) ?? `M${a.x},${a.y}Q${control.x},${control.y} ${b.x},${b.y}`;
  const at = (t: number) => {
    if (route) return route.point(t * route.length);
    const v = 4 * t * (1 - t);
    return {x: a.x + dx * t + sway * v, y: a.y + dy * t - rise * v};
  };
  const tangent = (t: number) => {
    if (circle) {
      const p = at(t);
      return {x: -(p.y - circle.center.y) * circle.sweep, y: (p.x - circle.center.x) * circle.sweep};
    }
    const v = 4 - 8 * t;
    return {x: dx + sway * v, y: dy - rise * v};
  };
  const angle = (t: number) => {
    let p = tangent(t);
    if (Math.hypot(p.x, p.y) < 1e-8) p = tangent(t < 0.5 ? 1 : 0);
    return directionOf({x: 0, y: 0}, p);
  };
  const peak = circle
    ? arcPeak(circle.angle, circle.sweep, a, b)
    : rise > 0
      ? toTime(0.5 - dy / (8 * rise))
      : a.y <= b.y
        ? 0
        : 1;
  // A sideways arc can have several perpendicular feet. Bracket every local minimum
  // before refining, then choose the one nearest the pointer in the rendered plane.
  function closest(q: Point) {
    const d = (t: number) => {
      const p = at(t);
      return (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    };
    let t = d(0) <= d(1) ? 0 : 1;
    const n = 32;
    for (let i = 0; i <= n; i++) {
      const mid = i / n;
      if ((i && d(mid) > d(mid - 1 / n)) || (i < n && d(mid) > d(mid + 1 / n))) continue;
      let left = toTime(mid - 1 / n),
        right = toTime(mid + 1 / n);
      for (let j = 0; j < 36; j++) {
        const step = (right - left) / 3;
        if (d(left + step) < d(right - step)) right -= step;
        else left += step;
      }
      const v = (left + right) / 2;
      if (d(v) < d(t)) t = v;
    }
    return {t, point: at(t), distance: distance(q, at(t))};
  }
  return {
    arc,
    a,
    b,
    middle,
    bend,
    circle,
    control,
    half,
    path,
    rise,
    sway,
    fixedRise,
    fixedSway,
    at,
    tangent,
    angle,
    peak,
    closest,
  };
}
export type ArcLayout = ReturnType<typeof trajectoryArc>;

/** Invert distance along a quadratic. In a frame parallel to the constant
 * acceleration, only the first component of velocity varies with time. */
export function distanceToTime(curve: ArcLayout) {
  const identity = (t: number) => t;
  if (curve.circle) return identity;
  const a = curve.tangent(0),
    b = curve.tangent(1);
  const dx = b.x - a.x,
    dy = b.y - a.y,
    speedChange = Math.hypot(dx, dy);
  if (speedChange <= 1e-8 * Math.max(1, Math.hypot(a.x, a.y))) return identity;
  const start = (a.x * dx + a.y * dy) / speedChange;
  const normal = Math.abs((a.y * dx - a.x * dy) / speedChange);
  const integral = (t: number) => {
    const v = start + speedChange * t;
    return v * Math.hypot(v, normal) + (normal > 1e-12 ? normal * normal * Math.asinh(v / normal) : 0);
  };
  const lower = integral(0),
    whole = integral(1) - lower;
  if (whole <= 1e-12) return identity;
  return (fraction: number) => {
    if (fraction <= 0 || fraction >= 1) return toTime(fraction);
    const target = lower + whole * fraction;
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      if (integral(mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
}

export function snapTime(curve: ArcLayout, p: Point, z: number, shift = false, free = false): TrajectoryPoint["at"] {
  const {t} = curve.closest(p);
  if (!free) {
    const nearest = [0, 1, curve.peak, 0.5, 0.25, 0.75]
      .map((v) => ({v, d: distance(curve.at(t), curve.at(v))}))
      .sort((a, b) => a.d - b.d)[0];
    if (nearest.d * z < 7) return nearest.v === curve.peak && curve.peak > 0 && curve.peak < 1 ? "peak" : nearest.v;
    if (shift) return Math.round(t * 10) / 10;
  }
  return timeValue(t);
}
export function trajectoryLayout(m: TrajectoryMark) {
  const fs = m.fontSize ?? 22,
    sw = m.strokeWidth ?? 1.15;
  const curves = m.arcs.map(trajectoryArc);
  if (!curves.length || new Set(m.arcs.map((q) => q.id)).size !== curves.length)
    throw Error(tr('운동 경로마다 고유한 이름이 필요합니다.'));
  const defaultRadius = (kind: TrajectorySymbol) =>
    fs * (kind === "dot" ? 0.17 : kind === "none" ? 0 : kind === "direction" ? 0.25 : 0.39);
  const points = (m.points ?? []).map((p, i) => {
    const curve = curves.find((c) => c.arc.id === p.arc);
    if (!curve) throw Error(tr('위치점에 해당하는 운동 경로가 없습니다.'));
    const time = p.at === "peak" ? curve.peak : p.at,
      pin = curve.at(time),
      kind = p.kind ?? "dot";
    const radius = kind === "none" ? 0 : (p.radius ?? defaultRadius(kind));
    const phi = curve.angle(time);
    const source = kind === "ball" || kind === "outline" || kind === "ghost" ? p.contact : undefined;
    const contact = source && {...source, angle: source.relative ? signedTurn(0, source.angle + phi) : source.angle};
    const off = contact ? offsetPoint(pin, contact.angle, radius) : pin;
    const anchor = contact?.rim ? pin : off;
    const foot = contact?.rim ? off : pin;
    const v = p.vector,
      angle = (v?.angle ?? phi) + (v && v.length < 0 ? 180 : 0);
    const gap = v?.gap ?? (radius > 0 ? fs * 0.1 : 0);
    const start = offsetPoint(anchor, angle, radius + gap);
    const tip = offsetPoint(start, angle, Math.abs(v?.length ?? 0));
    const shaft = between(start, tip);
    const arrow = v
      ? {
          v,
          start,
          angle,
          tip,
          shaft,
          strokeWidth: v.strokeWidth ?? sw * 1.8,
          headLength: v.headLength ?? fs * 0.5,
          headWidth: v.headWidth ?? fs * 0.38,
        }
      : undefined;
    const headingAngle = phi + (p.reverse ? 180 : 0);
    const heading =
      kind === "direction"
        ? {
            angle: headingAngle,
            start: offsetPoint(anchor, headingAngle, -radius),
            tip: offsetPoint(anchor, headingAngle, radius),
          }
        : undefined;
    const labelDy = time === curve.peak && time > 0 && time < 1 ? -radius - fs * 0.79 : radius + fs * 0.76;
    return {p, i, curve, time, pin, contact, anchor, foot, kind, radius, angle, phi, arrow, heading, labelDy};
  });
  return {curves, points, fs, sw, defaultRadius};
}
export type TrajectoryLayout = ReturnType<typeof trajectoryLayout>;
