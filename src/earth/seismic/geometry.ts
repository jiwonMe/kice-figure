import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {between, offsetPoint} from "../../graphics/diagram-vector.js";
import type {SeismicMapMark as MapMark, SeismicStation as Station, SeismicSectionMark} from "./types.js";

export const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
export const add = (p: Point, v: Point, t = 1) => ({x: p.x + t * v.x, y: p.y + t * v.y});
export const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const normal = (v: Point) => ({x: v.y, y: -v.x});
const eps = 1e-8;
export function unit(a: Point, b: Point) {
  const d = length(a, b);
  return d < eps ? {x: 1, y: 0} : {x: (b.x - a.x) / d, y: (b.y - a.y) / d};
}
/** The chord is real only when the circles meet. Keep the radical axis even if not. */
export function radical(a: Station, b: Station, scale: number) {
  const d = length(a, b);
  if (!a.distance || !b.distance || d < eps) return;
  const ra = a.distance * scale,
    rb = b.distance * scale,
    u = unit(a, b),
    n = normal(u);
  const t = (d * d + (ra - rb) * (ra + rb)) / (2 * d),
    foot = add(a, u, t),
    power = (ra - t) * (ra + t);
  const height = Math.sqrt(Math.max(0, power));
  const chord = power >= -eps ? ([add(foot, n, height), add(foot, n, -height)] as const) : undefined;
  return {a, b, u, n, foot, t, power, height, chord};
}
export function studyStations(m: MapMark) {
  return (m.construction?.stations ?? [])
    .map((id) => m.stations.find((s) => s.id === id))
    .filter((s): s is Station => !!s);
}
export function study(m: MapMark) {
  const setup = m.construction;
  if (!setup) return;
  const stations = studyStations(m);
  if (setup.stations.length !== stations.length || stations.some((s) => !s.distance)) return;
  const [a, b, c] = stations,
    pair = radical(a, b, m.kmScale);
  if (!pair) return;
  if (!c) {
    const point = pair.chord?.[setup.side === -1 ? 1 : 0];
    return {stations, pair, axes: [pair], point, depth: undefined};
  }
  const q = radical(a, c, m.kmScale),
    r = radical(b, c, m.kmScale);
  if (!q || !r) return;
  const den = dot(q.u, pair.n);
  const axes = [pair, q, r];
  // Intersect both radical axes. Near collinearity cannot locate an epicentre.
  if (Math.abs(den) < eps) return {stations, pair, axes, point: undefined, depth: undefined};
  const h = (q.t - dot(add(pair.foot, a, -1), q.u)) / den;
  const point = add(pair.foot, pair.n, h);
  const square = pair.power - h * h;
  const depth = square >= -eps ? Math.sqrt(Math.max(0, square)) / m.kmScale : undefined;
  return {stations, pair, axes, point: depth == null ? undefined : point, depth};
}
export function canRestore(m: MapMark) {
  const g = study(m);
  if (!g)
    return (
      !!m.construction &&
      studyStations(m).length === m.construction.stations.length &&
      studyStations(m).some((s) => !s.distance)
    );
  return !g.point && (g.axes.length === 1 || Math.abs(dot(g.pair.n, g.axes[1].u)) >= eps);
}
export function studyWarning(m: MapMark) {
  if (new Set(m.stations.map((s) => s.id)).size !== m.stations.length) return "관측소 ID가 중복됩니다.";
  if (m.candidates && !m.stations.some((s) => s.id === m.candidates!.station))
    return "후보의 기준 관측소를 찾을 수 없습니다.";
  if (!m.construction) return;
  const ids = m.construction.stations,
    ss = studyStations(m);
  if (ss.length !== ids.length || ss.some((s) => !s.distance)) return "작도할 관측소와 거리 원을 먼저 지정하세요.";
  const s = study(m);
  if (!s) return "겹친 관측소를 벌리면 작도할 수 있습니다.";
  if (!s.point) {
    if (ids.length === 2) return "두 원이 만나지 않습니다. 거리 또는 관측소 위치를 조절하세요.";
    if (Math.abs(dot(s.pair.n, s.axes[1].u)) < eps) return "관측소 하나를 직선 밖으로 옮기세요.";
    return "세 거리에 맞는 진원이 없습니다. 거리를 늘리거나 관측소를 가깝게 옮기세요.";
  }
}
export function candidates(m: MapMark) {
  const pair = m.candidates,
    s = m.stations.find((s) => s.id === pair?.station);
  if (!pair || !s) return;
  const r = pair.distance * m.kmScale,
    angle = pair.bearing ?? 90;
  const ends = [offsetPoint(s, angle, r), offsetPoint(s, angle, -r)];
  return {s, ends};
}
export function rim(s: Station, scale: number) {
  return offsetPoint(s, s.bearing ?? 45, (s.distance ?? 0) * scale);
}
export function dimension(a: Point, b: Point, bend: number) {
  const center = between(a, b),
    n = normal(unit(a, b));
  const label = add(center, n, bend),
    control = add(label, n, bend);
  return {center, n, label, control};
}
export function section(m: SeismicSectionMark) {
  const sign = m.direction === "right" ? 1 : -1,
    station = {x: m.stationX, y: 0};
  const radius = m.distance * m.kmScale;
  const ray = (degrees: number, r: number) => offsetPoint(station, sign === -1 ? degrees - 180 : -degrees, r);
  const source = ray(m.angle, radius),
    foot = {x: source.x, y: 0};
  const fs = m.fontSize ?? 21;
  const angleRadius = Math.min(m.angleRadius ?? fs * 3, radius * 0.93);
  const angleStart = ray(0, angleRadius),
    angleEnd = ray(m.angle, angleRadius),
    angleMid = ray(m.angle / 2, angleRadius);
  const arc = dimension(station, source, sign === 1 ? -(m.measure?.bend ?? fs) : (m.measure?.bend ?? fs));
  const house = m.houseSize ?? fs * 2.1;
  const depthSide = {x: sign === -1 ? -(m.depthOffset ?? fs * 0.8) : m.width + (m.depthOffset ?? fs * 0.8), y: 0};
  const ground = {x: sign === -1 ? 0 : m.width, y: 0};
  return {
    sign,
    station,
    source,
    foot,
    depth: source.y / m.kmScale,
    angleStart,
    angleEnd,
    angleMid,
    angleRadius,
    arc,
    house,
    ground,
    depthSide,
  };
}
export function quantity(text: string, distance: number | undefined, angle?: number, depth?: number) {
  const fmt = (value: number | undefined, raw: string) => (value == null ? raw : String(+value.toFixed(2)));
  return text.replace(/\{(거리|각도|깊이)\}/g, (raw, k) =>
    fmt(k === "거리" ? distance : k === "각도" ? angle : depth, raw),
  );
}
