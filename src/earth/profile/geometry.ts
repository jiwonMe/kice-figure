import { t as tr } from "../../i18n/index.js";
import {cubicSegment, type CurveKnot} from "../../graphics/cubic.js";
import {curveRuler} from "../../graphics/curve-ruler.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {
  maxArrows,
  maxLevels,
  maxSites,
  type TerrainProfileMark as Profile,
  type SlopeControl,
  type ElevationLevel,
} from "./types.js";

export const smooth: SlopeControl = {run: 0.42, rise: 0};
export const linear: SlopeControl = {run: 1 / 3, rise: 1 / 3};
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
export const round = (n: number) => +n.toPrecision(12);
/** Roughly a thousand vertical stops across the profile. Ctrl-drag and
 * typed measurements retain full precision, independently of printing. */
export const dragHeightDigits = (m: Profile) => clamp(Math.ceil(Math.log10(500 / (m.ceiling - (m.datum ?? 0)))), 0, 6);
export const dragHeight = (m: Profile, v: number) => clamp(+v.toFixed(dragHeightDigits(m)), m.datum ?? 0, m.ceiling);
export const labelHeight = (m: Profile, v: number) =>
  String(+v.toFixed(m.labelDigits ?? Math.max(3, dragHeightDigits(m))));
export const levelY = (m: Profile, value: number) => (m.height * (m.ceiling - value)) / (m.ceiling - (m.datum ?? 0));
export const elevationAt = (m: Profile, y: number) => round(m.ceiling - (y / m.height) * (m.ceiling - (m.datum ?? 0)));
export const validHeight = (m: Profile, value: number) =>
  Number.isFinite(value) && value >= (m.datum ?? 0) && value <= m.ceiling;
export function elevation(m: Profile, level: ElevationLevel) {
  if (level.elevation !== undefined) return level.elevation;
  const site = m.points.find((p) => p.id === level.site);
  if (!site) throw Error(tr('고도선에 연결한 지점이 없습니다. {0}', level.site));
  return site.elevation;
}
const fraction = (v: number) => v >= 0 && v <= 1;
export function checkProfile(m: Profile) {
  if (!(m.width > 0 && m.height > 0 && m.ceiling > (m.datum ?? 0))) throw Error(tr('단면 크기와 고도 범위를 확인하세요.'));
  if (m.points.length < 2 || m.points.length > maxSites)
    throw Error(tr('지형 단면은 2~{0}개 지점으로 정합니다.', maxSites));
  const ids = new Set<string>();
  for (const [i, p] of m.points.entries()) {
    if (!p.id.trim() || ids.has(p.id)) throw Error(tr('지점 ID는 중복되지 않게 입력하세요. {0}', p.id));
    ids.add(p.id);
    if (!fraction(p.at) || (i > 0 && p.at <= m.points[i - 1].at))
      throw Error(tr('지점은 왼쪽부터 가로 위치가 증가하도록 배치하세요. {0}', p.id));
    if (!validHeight(m, p.elevation)) throw Error(tr('{0}의 고도가 단면 범위를 벗어납니다.', p.id));
    for (const handle of [p.incoming, p.outgoing])
      if (handle && (!fraction(handle.run) || !fraction(handle.rise)))
        throw Error(tr('경사 손잡이는 두 지점 사이에 놓으세요.'));
    if (p.arrows?.length && i === m.points.length - 1) throw Error(tr('마지막 지점에는 다음 경사면이 없습니다.'));
    if ((p.arrows?.length ?? 0) > maxArrows)
      throw Error(tr('한 구간에는 바람 화살표를 {0}개까지 놓을 수 있습니다.', maxArrows));
    for (const a of p.arrows ?? []) {
      const to = a.endSite === undefined ? i : m.points.findIndex((q) => q.id === a.endSite);
      if (to < i || to >= m.points.length - 1 || !fraction(a.start) || !fraction(a.end) || i + a.start >= to + a.end)
        throw Error(tr('화살표 범위를 확인하세요. {0}', p.id));
    }
  }
  if ((m.levels?.length ?? 0) > maxLevels) throw Error(tr('고도선은 {0}개까지 지원합니다.', maxLevels));
  for (const level of m.levels ?? [])
    if (!validHeight(m, elevation(m, level))) throw Error(tr('고도선이 단면 범위를 벗어납니다.'));
}
export function sitePoint(m: Profile, i: number): Point {
  const p = m.points[i];
  return {x: p.at * m.width, y: levelY(m, p.elevation)};
}
export function controlVector(a: Point, b: Point, h: SlopeControl = smooth) {
  return {x: (b.x - a.x) * h.run, y: (b.y - a.y) * h.rise};
}
export function controlRatio(a: Point, b: Point, v: Point): SlopeControl {
  return {run: round(clamp(v.x / (b.x - a.x))), rise: Math.abs(b.y - a.y) > 1e-9 ? round(clamp(v.y / (b.y - a.y))) : 0};
}
export function profileKnots(m: Profile): CurveKnot[] {
  const points = m.points.map((_, i) => sitePoint(m, i));
  return points.map((p, i) => ({
    ...p,
    ...(i > 0 && {in: controlVector(p, points[i - 1], m.points[i].incoming)}),
    ...(i + 1 < points.length && {out: controlVector(p, points[i + 1], m.points[i].outgoing)}),
  }));
}
export function slope(a: CurveKnot, b: CurveKnot) {
  const segment = cubicSegment(a, b);
  const ruler = curveRuler([a, b]);
  return {segment, ruler};
}
export type Slope = ReturnType<typeof slope>;
/** Both handles are inside the two endpoints' rectangle. Each component
 * is monotone, including a flat summit or coincident handle. */
export function crossing(s: Slope, y: number, far = false) {
  const {a, b, at} = s.segment;
  if (y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) return;
  if (a.y === b.y) return far ? b : a;
  if (y === a.y) return a;
  if (y === b.y) return b;
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    if (at(t).y < y === b.y > a.y) lo = t;
    else hi = t;
  }
  return {...at((lo + hi) / 2), y};
}
export function profileGeometry(m: Profile) {
  checkProfile(m);
  const knots = profileKnots(m);
  const slopes = knots.slice(1).map((p, i) => slope(knots[i], p));
  const levels = (m.levels ?? []).map((guide) => {
    const value = elevation(m, guide),
      y = levelY(m, value);
    const edge = guide.reach === "edge",
      far = guide.reach === "last";
    let x = m.width;
    if (guide.site !== undefined && !guide.reach) x = knots[m.points.findIndex((p) => p.id === guide.site)].x;
    else if (!edge)
      for (let i = 0; i < slopes.length; i++) {
        const intercept = crossing(slopes[far ? slopes.length - i - 1 : i], y, far);
        if (intercept) {
          x = intercept.x;
          break;
        }
      }
    return {x, y, value, guide};
  });
  return {knots, slopes, levels};
}
export type ProfileGeometry = ReturnType<typeof profileGeometry>;
