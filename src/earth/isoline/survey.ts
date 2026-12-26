import { t as tr } from "../../i18n/index.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {simplifyStroke} from "../../drawing/free-drawing.js";
import {fieldLine} from "./layout.js";
import type {ContourLine, IsolineMapMark as Field, ObservationGrid, SurveyBounds} from "./types.js";

export type LonLat = {lon: number; lat: number};
type Frame = Pick<Field, "width" | "height">;
export function surveyProjection(m: Frame, g: SurveyBounds) {
  const {west, south, east, north} = g;
  if (!(west >= -180 && west < east && east <= 180 && south >= -90 && south < north && north <= 90))
    throw Error(tr('지도 범위를 확인하세요. 서쪽은 동쪽보다 작고, 남쪽은 북쪽보다 작아야 합니다.'));
  const at = ({x, y}: Point): LonLat => ({
    lon: west + ((east - west) * x) / m.width,
    lat: north - ((north - south) * y) / m.height,
  });
  const point = ({lon, lat}: LonLat) => ({
    x: ((lon - west) / (east - west)) * m.width,
    y: ((north - lat) / (north - south)) * m.height,
  });
  const lat = ((north + south) * Math.PI) / 360;
  // WGS84 length of one degree at the centre of a local topographic sheet.
  const mx = 111412.84 * Math.cos(lat) - 93.5 * Math.cos(3 * lat) + 0.118 * Math.cos(5 * lat);
  const my = 111132.92 - 559.82 * Math.cos(2 * lat) + 1.175 * Math.cos(4 * lat) - 0.0023 * Math.cos(6 * lat);
  const width = mx * (east - west),
    height = my * (north - south);
  return {at, point, width, height, metresPerUnit: width / m.width};
}

/** Bilinear interpolation of the retained observations. This reads the
 * geographic measurements, even if the author has reshaped a printed line. */
export function readObservation(m: Frame, grid: ObservationGrid, p: Point) {
  const a = grid.values,
    n = a[0].length - 1,
    k = a.length - 1;
  const x = (p.x / m.width) * n,
    y = (p.y / m.height) * k;
  if (x < 0 || y < 0 || x > n || y > k) return;
  const i = Math.min(n - 1, Math.floor(x)),
    j = Math.min(k - 1, Math.floor(y)),
    u = x - i,
    v = y - j;
  return (a[j][i] * (1 - u) + a[j][i + 1] * u) * (1 - v) + (a[j + 1][i] * (1 - u) + a[j + 1][i + 1] * u) * v;
}

export function retainPath(points: Point[], closed: boolean, cell: number, grid: ObservationGrid) {
  const min = (grid.minSpan ?? 0) * cell;
  if (min > 0) {
    let x = Infinity,
      y = Infinity,
      x2 = -Infinity,
      y2 = -Infinity;
    for (const p of points) {
      x = Math.min(x, p.x);
      y = Math.min(y, p.y);
      x2 = Math.max(x2, p.x);
      y2 = Math.max(y2, p.y);
    }
    if (Math.max(x2 - x, y2 - y) < min) return;
  }
  const eps = cell * (grid.tolerance ?? 0);
  if (eps <= 0) return points;
  const q = simplifyStroke(closed ? [...points, points[0]] : points, eps);
  if (closed) q.pop();
  return q.length >= (closed ? 3 : 2) ? q : points;
}
export function placeSurveyTags(m: Field, lines: ContourLine[], g: SurveyBounds) {
  const {point} = surveyProjection(m, g);
  const byLevel = new Map<number, ReturnType<typeof fieldLine>[]>();
  for (const t of g.tags ?? []) {
    const p = point(t);
    if (p.x < 0 || p.x > m.width || p.y < 0 || p.y > m.height) continue;
    let atLevel = byLevel.get(t.value);
    if (!atLevel) {
      atLevel = lines.filter((l) => l.gridLevel === t.value).map((q) => fieldLine(m, q));
      byLevel.set(t.value, atLevel);
    }
    let distance = Infinity,
      at = 0,
      line: ContourLine | undefined;
    for (const l of atLevel) {
      const h = l.ruler.nearest(p);
      if (h.distance < distance) {
        distance = h.distance;
        at = h.at;
        line = l.q;
      }
    }
    if (!line || distance > Math.min(m.width, m.height) * 0.12) continue;
    (line.labels ??= []).push(+at.toFixed(6));
    if (t.angle != null) {
      line.angle = t.angle;
      line.follow = false;
    }
    if (t.haloWidth != null) line.haloWidth = t.haloWidth;
  }
}

/** Shift-drag steps through conventional survey distances, irrespective of
 * page zoom. Free dragging selects the nearest whole metre. */
export function mapDistance(m: Field, length: number, snap = false) {
  const rate = surveyProjection(m, m.grid!.geo!).metresPerUnit;
  const target = Math.max(rate, rate * length, 1);
  const base = 10 ** Math.floor(Math.log10(target));
  const metres = snap
    ? [1, 2, 2.5, 5, 10].map((v) => v * base).reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a))
    : Math.round(target);
  const width = Number((metres / rate).toFixed(6));
  const text = metres >= 1000 ? Number((metres / 1000).toFixed(4)) + " km" : metres + " m";
  return {width, text};
}
