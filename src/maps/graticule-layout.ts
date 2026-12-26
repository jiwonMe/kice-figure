import { t as tr } from "../i18n/index.js";
import {coordinateGrid} from "./coordinate-grid.js";
import {coordinateLines} from "./coordinate-lines.js";
import {geoStream, type GeoStream, type GeoProjection} from "d3-geo";
import type {Graticule, WorldMapMark} from "./world-types.js";
import {mapProjection, onGlobe} from "./world-projection.js";
import {printLabelWidth} from "../print/typography.js";

type Point = {x: number; y: number};
type Segment = Point[];
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const round = (n: number) => Math.round(n * 1000) / 1000;
export function degreeText({axis, degrees: n}: Graticule) {
  const sign = axis === "lat" ? (n > 0 ? "N" : "S") : n > 0 ? "E" : "W";
  return Math.abs(n) + "°" + (n === 0 || Math.abs(n) === 180 ? "" : sign);
}

/** Stream through the projection so the dateline, globe horizon and frame
 * split the reference exactly as they split the coast. Never join clipped pieces. */
function visibleSegments(project: ReturnType<typeof mapProjection>, g: Graticule) {
  const lat = g.axis === "lat",
    v = g.degrees;
  if (!Number.isFinite(v) || Math.abs(v) > (lat ? 90 : 180))
    throw RangeError(lat ? tr('위도는 −90°부터 90°까지입니다.') : tr('경도는 −180°부터 180°까지입니다.'));
  const pieces: Segment[] = [];
  let current: Segment = [];
  const target: GeoStream = {
    lineStart() {
      current = [];
    },
    point(x, y) {
      if (!Number.isFinite(x + y)) return;
      const p = {x, y};
      if (!current.length || dist(p, current.at(-1)!) > 1e-6) current.push(p);
    },
    lineEnd() {
      if (current.length > 1) pieces.push(current);
    },
    polygonStart() {},
    polygonEnd() {},
    sphere() {},
  };
  const [a, b] = g.range ?? (lat ? [-180, 180] : [-89.9999982, 89.9999982]);
  if (!Number.isFinite(a + b) || Math.max(Math.abs(a), Math.abs(b)) > (lat ? 180 : 90) || a === b)
    throw new RangeError(tr('위경선 구간의 두 좌표를 확인하세요.'));
  const span = lat && b < a ? b - a + 360 || 360 : b - a;
  const count = Math.max(1, Math.ceil(Math.abs(span) / (lat ? 1 : 5)));
  const points = Array.from({length: count + 1}, (_, i) => {
    const t = a + (i / count) * span;
    return lat ? [t > 180 ? t - 360 : t, v] : [v, Math.max(-89.999999, Math.min(89.999999, t))];
  });
  geoStream({type: "LineString", coordinates: points}, project.stream(target));
  // The numeric wrap at ±180° can land in the middle of a Pacific-centred
  // sheet. Stitch those endpoints only where they coincide on paper.
  if (lat && pieces.length > 1 && dist(pieces.at(-1)!.at(-1)!, pieces[0][0]) < 1e-5) {
    const first = pieces.shift()!;
    pieces.at(-1)!.push(...first.slice(1));
  }
  const dim = lat ? "x" : "y";
  for (const part of pieces) if (part.at(-1)![dim] < part[0][dim]) part.reverse();
  return pieces;
}
function length(a: Segment) {
  return a.reduce((sum, q, i) => sum + (i ? dist(a[i - 1], q) : 0), 0);
}
function along(piece: Segment, offset: number) {
  let remaining = Math.max(offset, 0);
  for (let i = 1; i < piece.length; i++) {
    const a = piece[i - 1],
      b = piece[i],
      w = dist(a, b);
    if (remaining <= w) return {x: a.x + ((b.x - a.x) * remaining) / w, y: a.y + ((b.y - a.y) * remaining) / w};
    remaining -= w;
  }
  return piece.at(-1)!;
}
/** Average the tangent over a short part of the projected line so a
 * resampling vertex cannot flip a caption upside down. */
function tangent(piece: Segment, offset: number, r: number) {
  const a = along(piece, offset - r),
    b = along(piece, offset + r);
  const raw = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return round(raw > 90 ? raw - 180 : raw <= -90 ? raw + 180 : raw);
}
export function captionBounds(w: number, h: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  return {w: c * w + s * h, h: s * w + c * h};
}
export function captionHandle(label: {x: number; y: number; w: number; angle: number}, unit: number, m: WorldMapMark) {
  const a = (label.angle * Math.PI) / 180;
  const d = label.w / 2 + unit * 16;
  const side = (sign: number) => ({x: label.x + sign * d * Math.cos(a), y: label.y + sign * d * Math.sin(a), sign});
  const room = ({x, y}: Point) => Math.min(x, y, m.width - x, m.height - y);
  const p = side(1),
    q = side(-1);
  return room(p) < 10 * unit && room(q) > room(p) ? q : p;
}
/** Only actual geographic endpoints are draggable, never a clipped
 * boundary, date-line split, or the hidden side of a globe. */
function rangeEnds(m: WorldMapMark, g: Graticule, project: GeoProjection) {
  const v = g.degrees;
  return (g.range ?? []).flatMap((degrees, i) => {
    const ll: [number, number] = g.axis === "lat" ? [degrees, v] : [v, degrees];
    if (!onGlobe(m, ...ll)) return [];
    const xy = project(ll);
    if (
      !xy ||
      !Number.isFinite(xy[0] + xy[1]) ||
      xy[0] < -1e-4 ||
      xy[1] < -1e-4 ||
      xy[0] > m.width + 1e-4 ||
      xy[1] > m.height + 1e-4
    )
      return [];
    return [{x: xy[0], y: xy[1], i, degrees, part: i === 0 ? ("graticuleFrom" as const) : ("graticuleTo" as const)}];
  });
}
function path(a: Segment) {
  return "M" + a.map((q) => round(q.x) + "," + round(q.y)).join("L");
}

export function graticuleLayout(m: WorldMapMark) {
  if (coordinateGrid(m))
    return coordinateLines(m).map((q) => ({
      ...q,
      ends: [],
      label: {...q.label, angle: q.g.labelAngle === "auto" ? (q.g.axis === "lat" ? 0 : 90) : (q.g.labelAngle ?? 0)},
    }));
  if (!m.graticules?.length) return [];
  const project = mapProjection(m).precision(0.09);
  return m.graticules.flatMap((g, i) => {
    const pieces = visibleSegments(project, g);
    if (!pieces.length) return [];
    const lat = g.axis === "lat";
    const sorted = pieces.map((points) => ({points, width: length(points)})).sort((a, b) => b.width - a.width);
    const {points, width} = sorted[0];
    const dim = lat ? "x" : "y";
    const low = pieces.reduce((a, b) => (a[0][dim] < b[0][dim] ? a : b));
    const high = pieces.reduce((a, b) => (a.at(-1)![dim] > b.at(-1)![dim] ? a : b));
    const fs = g.fontSize ?? (m.fontSize ?? 24) * 0.75;
    const text = g.label ?? degreeText(g);
    const font = g.label ? "kice:serif" : "kice:math";
    const labelWidth = printLabelWidth(text, fs, font);
    const tickLength = g.tickLength ?? fs * 0.47;
    const stroke = g.mode !== "ticks",
      ticks = !!g.mode && g.mode !== "line";
    const end = g.edge === "end";
    const startTick = [low[0], along(low, tickLength)];
    const last = high.at(-1)!;
    const endTick = [last, along(high, length(high) - tickLength)];
    const tickPath = ticks
      ? [...(!end || g.twin ? [path(startTick)] : []), ...(end || g.twin ? [path(endTick)] : [])].join("")
      : "";
    const linePath = stroke ? pieces.map(path).join("") : "";
    const tick = end ? endTick : startTick;
    const onLine = g.along !== undefined || (!ticks && !g.edge);
    const origin = onLine ? along(points, width * (g.along ?? 0.5)) : tick[0];
    const side = (end ? -1 : 1) * (g.outside ? -1 : 1);
    const pad = (ticks && !g.outside ? tickLength : 0) + fs * 0.14;
    const angle =
      g.labelAngle === "auto"
        ? tangent(
            onLine ? points : end ? high : low,
            onLine ? width * (g.along ?? 0.5) : end ? length(high) : 0,
            Math.max(0.01, labelWidth * 0.4),
          )
        : (g.labelAngle ?? 0);
    const span = captionBounds(labelWidth, fs * 1.04, angle);
    const x = origin.x + (onLine || !lat ? 0 : side * (pad + span.w / 2)) + (g.dx ?? 0);
    const y = origin.y + (onLine || lat ? 0 : side * (pad + span.h / 2)) + (g.dy ?? 0);
    const label = {x, y, w: labelWidth + fs * 0.24, h: fs * 1.16, angle};
    // Keep a line's grip clear of its caption, even for names centred on the line.
    const primary = ticks
      ? along(end ? high : low, end ? length(high) - tickLength / 2 : tickLength / 2)
      : along(points, width * 0.25);
    const overlap =
      text &&
      Math.abs(primary.x - label.x) < span.w / 2 + fs * 0.3 &&
      Math.abs(primary.y - label.y) < span.h / 2 + fs * 0.24;
    const grip = overlap && stroke ? along(points, width * 0.75) : primary;
    return [
      {i, g, fs, text, font, label, grip, linePath, tickPath, tickLength, origin, ends: rangeEnds(m, g, project)},
    ];
  });
}
