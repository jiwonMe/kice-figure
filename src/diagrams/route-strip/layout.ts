import type {RouteRow, RouteStripMark} from "./types.js";
import {routeRows, routeStops} from "./types.js";
import {labelBox, type OffsetLabel} from "../../graphics/diagram-label.js";
import {polyline} from "../../graphics/projected.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";

import {routeWeights} from "./distance.js";

export function routePositions(row: RouteRow) {
  const stops = row.stops;
  if (stops.length < 2 || stops.length > routeStops || new Set(stops.map((s) => s.id)).size !== stops.length)
    throw Error("한 경로에 서로 다른 ID의 지점을 2~" + routeStops + "개 넣으세요.");
  const last = stops.length - 1;
  if (stops[0].distance || (stops[0].at ?? 0) !== 0 || (stops[last].at ?? 1) !== 1)
    throw Error("첫 지점에는 도착 거리를 넣을 수 없습니다. 경유지만 위치를 지정할 수 있습니다.");
  const weights = row.spacing === "distance" ? routeWeights(row) : undefined;
  if (row.spacing === "distance" && !weights)
    throw Error("거리 비례 배치에는 한 가지 단위로 적은 양수만 쓸 수 있습니다.");
  const sums = [0];
  for (let i = 1; i <= last; i++) sums.push(sums[i - 1] + (weights?.[i - 1] ?? 1));
  const positions = [0];
  let prior = 0;
  for (let i = 1; i <= last; i++) {
    const at = i === last ? 1 : stops[i].at;
    if (at === undefined) continue;
    if (!(at > positions[prior] && at <= 1 && sums[i] > sums[prior] && Number.isFinite(sums[i])))
      throw Error("경유지 위치는 출발지와 도착지 사이에서 오름차순으로 지정하세요.");
    for (let j = prior + 1; j < i; j++)
      positions[j] = positions[prior] + ((at - positions[prior]) * (sums[j] - sums[prior])) / (sums[i] - sums[prior]);
    positions[i] = at;
    prior = i;
  }
  if (positions.some((t, j) => j > 0 && !(t > positions[j - 1]))) throw Error("서로 다른 지점 위치를 지정하세요.");
  return positions;
}

export function routeLayout(m: RouteStripMark) {
  if (!m.rows.length || m.rows.length > routeRows || new Set(m.rows.map((row) => row.id)).size !== m.rows.length)
    throw Error("서로 다른 ID의 경로를 1~" + routeRows + "개 넣으세요.");
  const {width: w, fontSize: fs = 20, strokeWidth: sw = 1} = m;
  const gap = m.rowGap ?? fs * 4.65,
    height = m.height ?? fs * 1.52,
    half = height / 2;
  const headWidth = Math.max(height, m.headWidth ?? height * 1.45);
  const endRadius = m.endRadius ?? fs * 1.08,
    stopRadius = m.stopRadius ?? fs * 0.75;
  const rows = m.rows.map((row, i) => {
    const y = i * gap + (row.dy ?? 0);
    const dir = row.reverse ? -1 : 1;
    const x = (d: number) => (row.reverse ? w - d : d);
    const at = routePositions(row);
    const stops = row.stops.map((spec, j) => {
      const end = j === 0 || j === at.length - 1;
      const radius = spec.radius ?? (end ? endRadius : stopRadius);
      const center = {x: x(at[j] * w), y};
      return {spec, j, at: at[j], center, end, radius, fill: spec.fill ?? (end ? "#cccccc" : "#e6e6e6")};
    });
    const tip = Math.max(0, w - stops.at(-1)!.radius);
    const headLength = Math.min(
      m.headLength ?? height * 0.72,
      Math.max(0, tip - w * at[at.length - 2] - stops.at(-2)!.radius) * 0.7,
    );
    const neck = tip - headLength;
    const points = [
      {x: x(0), y: y - half},
      {x: x(neck), y: y - half},
      {x: x(neck), y: y - headWidth / 2},
      {x: x(tip), y},
      {x: x(neck), y: y + headWidth / 2},
      {x: x(neck), y: y + half},
      {x: x(0), y: y + half},
    ];
    const path = polyline(...points) + "Z";
    const labels: {
      j: number;
      field: "caption" | "label" | "distance";
      text: OffsetLabel;
      origin: Point;
      size: number;
      box: ReturnType<typeof labelBox>;
    }[] = [];
    const legs = stops.slice(1).map(({center, j, spec, radius}) => {
      const prev = stops[j - 1];
      const start = prev.center.x + dir * prev.radius;
      const end = center.x - dir * (radius + (j === stops.length - 1 ? headLength : 0));
      const room = (end - start) * dir;
      const mid = {x: room >= 0 ? (start + end) / 2 : (prev.center.x + center.x) / 2, y};
      return {j, start, end, mid, room, distance: spec.distance};
    });
    for (const {j, spec, center, radius} of stops) {
      const position = {x: center.x, y: y + (spec.below ? 1 : -1) * (Math.max(radius, half) + fs * 0.66)};
      for (const field of ["label", "caption", "distance"] as const) {
        const text = spec[field];
        if (!text?.text) continue;
        const origin = field === "caption" ? position : field === "distance" ? {...legs[j - 1].mid} : center;
        const size = fs * (field === "label" ? 1 : field === "caption" ? 0.86 : 0.92);
        const d = field === "distance" ? legs[j - 1] : undefined;
        // Move an automatic caption outside a short leg. A manually placed
        // distance always wins and retains its original attachment point.
        if (d && text.dy == null && text.dx == null && labelBox(text, origin, size).width > d.room) {
          const under = !(spec.below || stops[j - 1].spec.below);
          origin.y = y + (under ? 1 : -1) * (Math.max(half, radius, stops[j - 1].radius, headWidth / 2) + size * 0.68);
        }
        labels.push({j, field, text, origin, size, box: labelBox(text, origin, size)});
      }
    }
    return {i, row, y, dir, stops, legs, labels, path, headLength, neck: x(neck), tip: x(tip)};
  });
  return {rows, fs, sw, width: w, gap, height, headWidth, endRadius, stopRadius};
}
export type RouteLayout = ReturnType<typeof routeLayout>;

/** Width needed for complete labels in the lane without moving the
 * numbered stations. The distance proportions stay exact even if the
 * first leg is much shorter than the rest. No implicit page resizing. */
export function fitRouteWidth(m: RouteStripMark, layout = routeLayout(m)) {
  let width = 0;
  for (const {labels, stops, legs} of layout.rows) {
    const captions = labels.filter((l) => l.field === "caption");
    for (const {j, distance} of legs) {
      const a = stops[j - 1],
        b = stops[j];
      const d = distance?.text ? labelBox(distance, a.center, layout.fs * 0.92) : undefined;
      const arrow = b.end ? (m.headLength ?? layout.height * 0.72) : 0;
      const room = a.radius + b.radius + arrow + Math.max(arrow * 0.46, layout.fs * 0.3 + (d?.width ?? 0));
      width = Math.max(width, room / (b.at - a.at));
    }
    for (const [i, b] of captions.entries())
      for (const a of captions.slice(0, i)) {
        if (!!stops[a.j].spec.below !== !!stops[b.j].spec.below) continue;
        const min = (a.box.width + b.box.width) / 2 + layout.fs * 0.3;
        width = Math.max(width, min / (stops[b.j].at - stops[a.j].at));
      }
  }
  return Math.ceil(width * 100) / 100;
}
