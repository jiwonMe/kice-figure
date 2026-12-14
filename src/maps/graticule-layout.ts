import {coordinateGrid} from "./coordinate-grid.js";
import {coordinateLines} from "./coordinate-lines.js";
import {geoStream, type GeoStream} from "d3-geo";
import type {Graticule, WorldMapMark} from "./world-types.js";
import {mapProjection} from "./world-projection.js";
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
    throw RangeError(lat ? "위도는 −90°부터 90°까지입니다." : "경도는 −180°부터 180°까지입니다.");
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
  const points = lat
    ? Array.from({length: 361}, (_, i) => [i - 180, v])
    : Array.from({length: 37}, (_, i) => [v, (i - 18) * 4.9999999]);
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
function path(a: Segment) {
  return "M" + a.map((q) => round(q.x) + "," + round(q.y)).join("L");
}

export function graticuleLayout(m: WorldMapMark) {
  if (coordinateGrid(m)) return coordinateLines(m);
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
    const x = origin.x + (onLine || !lat ? 0 : side * (pad + labelWidth / 2)) + (g.dx ?? 0);
    const y = origin.y + (onLine || lat ? 0 : side * (pad + fs * 0.52)) + (g.dy ?? 0);
    const label = {x, y, w: labelWidth + fs * 0.24, h: fs * 1.16};
    // Keep a line's grip clear of its caption, even for names centred on the line.
    const primary = ticks
      ? along(end ? high : low, end ? length(high) - tickLength / 2 : tickLength / 2)
      : along(points, width * 0.25);
    const overlap =
      text &&
      Math.abs(primary.x - label.x) < label.w / 2 + fs * 0.18 &&
      Math.abs(primary.y - label.y) < label.h / 2 + fs * 0.18;
    const grip = overlap && stroke ? along(points, width * 0.75) : primary;
    return [{i, g, fs, text, font, label, grip, linePath, tickPath, tickLength, origin}];
  });
}
