import { t as tr } from "../i18n/index.js";
import {categoryKey} from "./categories/key.js";
import {overviewMap, detailMap} from "./world-enlargement.js";
import {cornerOf, insideFrame, windowMat} from "./enlargement-frame.js";
import {onGlobe} from "./world-projection.js";
import {coordinateGrid} from "./coordinate-grid.js";
import {scaleRect} from "./map-scale.js";
import {worldBarLayout} from "./world-distance.js";
import {placeItem, updatePlaces} from "./place-label.js";
import {readoutBox} from "./pin-readout.js";
import {windKey, windLayout} from "./wind/geometry.js";
import {pieBounds, pieFootprint, pieKey} from "./pie-geometry.js";
import {scaledPin} from "./pin-scale.js";
import {mapCardLayout} from "./coordinate-label.js";
import {bareLeader, extent, junctionKey} from "./map-leader.js";
import {pinProjector} from "./pin-coordinates.js";
import {type MapPin} from "./world-map.js";
import {koreaLayout} from "./korea-map.js";
import {type MapObject} from "./map-places.js";
import {type MapRegion, binLabel} from "./map-regions.js";
import {rowsOf, fontOf, mapRound, patchRows, type MapPoint} from "./map-edit.js";

export type MapItem = MapPoint & {id: string; row: MapRegion; size: number; dx: number; dy: number; pin?: MapPin};
export type MapBox = {x: number; y: number; width: number; height: number};
export const pinIndex = (id: string) => (id.startsWith("pin:") ? Number(id.slice(4)) : -1);
export function mapItems(m: MapObject, paths: (MapPoint & {id: string})[]) {
  const rows = new Map(rowsOf(m).map((r) => [r.id, r]));
  const visible = ({x, y}: MapPoint) => x >= 0 && x <= m.width && y >= 0 && y <= m.height;
  const items: MapItem[] = paths.filter(visible).map(({id, x, y}) => {
    const row = rows.get(id) ?? {id};
    const hub = bareLeader(row) && row.leaderHub;
    return {
      id,
      x,
      y,
      row,
      size: row.fontSize ?? fontOf(m),
      dx: hub ? hub.x - x : (row.dx ?? 0),
      dy: hub ? hub.y - y : (row.dy ?? 0),
    };
  });
  if (m.pins?.length) {
    const p = pinProjector(m);
    m.pins.forEach((original, i) => {
      const pin = scaledPin(m, original);
      const [x, y] = p([pin.lon, pin.lat])!;
      if (!visible({x, y})) return;
      const id = "pin:" + i;
      items.push({
        id,
        x,
        y,
        pin,
        row: {
          id,
          label: pin.label,
          card: pin.card,
          leader: pin.leader,
          leaderWidth: pin.leaderWidth,
          labelFill: pin.labelFill,
          labelFont: pin.labelFont,
          labelLeading: pin.labelLeading,
          haloWidth: pin.haloWidth,
          fontSize: pin.fontSize,
          radius: pin.symbol === "none" ? 0 : (pin.radius ?? 5),
          symbolFill: pin.fill,
        },
        size: pin.fontSize ?? fontOf(m),
        dx: pin.dx ?? 0,
        dy: pin.dy ?? -18,
      });
    });
  }
  return items;
}
export type LabelChange = Pick<
  MapRegion,
  | "card"
  | "label"
  | "dx"
  | "dy"
  | "leader"
  | "labelFill"
  | "labelFont"
  | "labelLeading"
  | "haloWidth"
  | "leaderWidth"
  | "fontSize"
  | "leaderStyle"
  | "leaderOnly"
  | "leaderHub"
  | "leaderRun"
  | "leaderLine"
  | "leaderTips"
  | "leaderCount"
>;
export function changeLabels(m: MapObject, ids: string[], set: (id: string, i: number) => LabelChange): MapObject {
  const changes = new Map(ids.map((id, i) => [id, set(id, i)]));
  const result = patchRows(
    m,
    ids.filter((id) => pinIndex(id) < 0),
    (r) => {
      const change = changes.get(r.id)!;
      // Typing at the joint restores a visible caption. A style-only edit
      // should retain the teacher's choice to hide it.
      const reveal =
        change.label !== undefined ||
        change.card ||
        change.leader === false ||
        (change.leaderStyle && change.leaderStyle !== "fork");
      const next = {...r, ...(r.leaderOnly && reveal && {leaderOnly: undefined}), ...change};
      if (next.leaderHub && !bareLeader(next)) delete next.leaderHub;
      return next;
    },
  );
  if (!result.pins || !ids.some((id) => pinIndex(id) >= 0)) return result;
  const pins = result.pins.map((pin, i) => {
    const change = changes.get("pin:" + i);
    if (!change) return pin;
    const {leaderOnly, leaderHub, leaderLine, leaderRun, leaderStyle, leaderCount, leaderTips, ...rest} = change;
    return {...pin, ...rest, label: change.label ?? pin.label};
  });
  return {...result, pins};
}
export function linkedLabels(m: MapObject, ids: string[]) {
  const set = new Set(ids);
  const rows = rowsOf(m);
  const joints = new Set(
    rows
      .filter((r) => set.has(r.id))
      .map(junctionKey)
      .filter(Boolean),
  );
  if (!joints.size) return ids;
  for (const r of rows) if (joints.has(junctionKey(r))) set.add(r.id);
  return [...set];
}
export function nudgeLabels(m: MapObject, ids: string[], x: number, y: number, autoLeader = false, separate = false) {
  const origins = new Map(rowsOf(m).map((r) => [r.id, r]));
  return changeLabels(m, separate ? ids : linkedLabels(m, ids), (id) => {
    const pin = pinIndex(id) >= 0 ? m.pins?.[pinIndex(id)] : undefined;
    const row = origins.get(id);
    if (row?.leaderHub && bareLeader(row))
      return {leaderHub: {...row.leaderHub, x: mapRound(row.leaderHub.x + x), y: mapRound(row.leaderHub.y + y)}};
    const dx = mapRound((pin?.dx ?? row?.dx ?? 0) + x),
      dy = mapRound((pin?.dy ?? row?.dy ?? (pin ? -18 : 0)) + y);
    return {
      dx,
      dy,
      ...(autoLeader && (pin ?? row)?.leader === undefined && Math.hypot(dx, dy) > fontOf(m) && {leader: true}),
    };
  });
}
export function labelBox({x, y, row, dx, dy, size, pin}: MapItem): MapBox {
  if (row.card) {
    const {width, height} = mapCardLayout(row.card, row.label ?? "", size, pin);
    return {x: x + dx - width / 2, y: y + dy - height / 2, width, height};
  }
  const {width, height} = extent(row.label ?? "", size, row, pin?.labelAngle);
  return {x: x + dx - width / 2, y: y + dy - height / 2, width, height};
}
/** Readout and title share a placement offset but have independent drag targets. */
export function occupiedLabelBox(item: MapItem) {
  const b = labelBox(item);
  const r = readoutBox(item);
  if (!r) return b;
  if (!item.row.label && !item.row.card) return r;
  const x = Math.min(r.x, b.x),
    y = Math.min(r.y, b.y);
  return {
    x,
    y,
    width: Math.max(r.x + r.width, b.x + b.width) - x,
    height: Math.max(r.y + r.height, b.y + b.height) - y,
  };
}
export function legendBox(m: MapObject): MapBox | undefined {
  const l = m.classes?.legend;
  if (!m.classes || !l) return;
  const s = l.fontSize ?? 13;
  const width =
    1.9 * s +
    Math.max(...m.classes.colors.map((_, i) => extent(l.labels?.[i] ?? binLabel(m.classes!.breaks, i), s).width));
  return {x: l.x, y: l.y, width, height: s * (1.55 * m.classes.colors.length - 0.55)};
}
export function mapBarLayout(m: MapObject) {
  if (m.type === "worldMap") return worldBarLayout(m);
  const bar = m.scaleBar;
  if (!bar) return;
  const width = bar.km * koreaLayout(m).scale;
  return {bar, width, rect: scaleRect(bar, width)};
}
export function scaleBox(m: MapObject): MapBox | undefined {
  return mapBarLayout(m)?.rect;
}
export const overlap = (a: MapBox, b: MapBox) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
function outside(m: MapObject, b: MapBox) {
  return (
    Math.max(0, -b.x) +
    Math.max(0, -b.y) +
    Math.max(0, b.x + b.width - m.width) +
    Math.max(0, b.y + b.height - m.height)
  );
}
type Surface = {clipped: boolean; map: MapObject; items: MapItem[]; radius: number; windows: MapBox[]; keys: MapBox[]};
function surface(map: MapObject, items: MapItem[], radius = 0, windows: MapBox[] = [], clipped = false): Surface {
  const keys = [
    categoryKey(map)?.box,
    legendBox(map),
    scaleBox(map),
    windKey(map.windStyle)?.box,
    pieKey(map.pieStyle)?.box,
  ].filter((b): b is MapBox => !!b);
  return {map, items, radius, windows, clipped, keys};
}
// Check the ink the student will see. Projection changes the spacing
// between pins but never scales a caption's paper offset.
function labelViews(m: MapObject, items: MapItem[]): Surface[] {
  if (m.type !== "worldMap" || !m.enlargements?.length || coordinateGrid(m)) return [surface(m, items)];
  const overview = overviewMap(m);
  const views: Surface[] = [];
  const windows: MapBox[] = [];
  for (const q of m.enlargements) {
    if (!onGlobe(m, q.lon, q.lat)) continue;
    const view = detailMap(m, q);
    const local = mapItems(view, []).filter((p) => insideFrame({...q, x: 0, y: 0}, p));
    views.push(surface(view, local, cornerOf(q), [], true));
    windows.push(windowMat(m, q) ?? q);
  }
  return [surface(overview, [...items.filter((q) => !q.pin), ...mapItems(overview, [])], 0, windows), ...views];
}
function overflow(view: Surface, b: MapBox) {
  const {map, radius: r} = view;
  const edges = outside(map, b);
  if (!r || edges) return edges;
  const dx = Math.max(0, r - b.x, b.x + b.width + r - map.width);
  const dy = Math.max(0, r - b.y, b.y + b.height + r - map.height);
  return Math.max(0, Math.hypot(dx, dy) - r);
}
const printable = (q: MapItem) => !bareLeader(q.row) && !!(q.row.label || q.row.card || q.pin?.readout);
type Chart = ReturnType<typeof pieFootprint>;
// A percentage beside a small slice occupies only its own text box, not
// the entire strip between two adjacent circles.
function touches(a: Chart, b: MapBox) {
  if (!overlap(a.box, b)) return false;
  const {x, y} = a.center;
  const dx = Math.max(b.x - x, 0, x - b.x - b.width),
    dy = Math.max(b.y - y, 0, y - b.y - b.height);
  return Math.hypot(dx, dy) < a.r || a.labels.some((t) => overlap(t, b) > 0);
}
function chartsTouch(a: Chart, b: Chart) {
  return (
    overlap(a.box, b.box) > 0 &&
    (Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < a.r + b.r ||
      a.labels.some((t) => touches(b, t)) ||
      b.labels.some((t) => touches(a, t)))
  );
}
export function labelIssues(m: MapObject, items: MapItem[]) {
  const issues = new Map<string, string[]>();
  function add(id: string, kind: string) {
    const row = issues.get(id) ?? [];
    if (!row.includes(kind)) row.push(kind);
    issues.set(id, row);
  }
  for (const view of labelViews(m, items)) {
    const labels = view.items.filter(printable);
    for (const item of view.items) {
      const name = placeItem(item);
      if (name) labels.push(name);
    }
    const boxes = labels.map(occupiedLabelBox);
    const style = view.map.pieStyle;
    if (style) {
      const charts = view.items.flatMap((q) => (q.pin?.pie ? [{q, b: pieFootprint(style, q.pin.pie, q)}] : []));
      for (const [i, {q, b}] of charts.entries()) {
        if (view.keys.some((k) => touches(b, k))) add(q.id, tr("범례·축척 겹침"));
        if (view.windows.some((k) => touches(b, k))) add(q.id, tr("확대도에 가림"));
        if (view.clipped && overflow(view, b.box) > q.size * 0.08) add(q.id, tr("도곽 밖"));
        for (let j = 0; j < i; j++)
          if (chartsTouch(b, charts[j].b)) {
            add(q.id, tr("원그래프 겹침"));
            add(charts[j].q.id, tr("원그래프 겹침"));
          }
        boxes.forEach((box, j) => {
          if (touches(b, box)) add(labels[j].id, tr("원그래프 겹침"));
        });
      }
    }
    for (const [i, item] of labels.entries()) {
      const b = boxes[i];
      if (item.row.card && !item.pin?.card?.coordinates && !item.row.label?.trim()) add(item.id, tr("빈 설명 카드"));
      if ((!item.row.card || view.clipped) && overflow(view, b) > item.size * 0.08) add(item.id, tr("도곽 밖"));
      if (view.windows.some((q) => overlap(q, b))) add(item.id, tr("확대도에 가림"));
      if (view.keys.some((l) => overlap(l, b))) add(item.id, tr("범례·축척 겹침"));
      for (let j = 0; j < i; j++) {
        if (overlap(b, boxes[j]) > item.size ** 2 * 0.015) {
          add(item.id, tr("글자 겹침"));
          add(labels[j].id, tr("글자 겹침"));
        }
        if (item.row.label && labels[j].row.label === item.row.label) {
          add(item.id, tr("기호 중복"));
          add(labels[j].id, tr("기호 중복"));
        }
      }
    }
  }
  return issues;
}
// Prefer the centre of the unit. When neighbouring answers crowd it, try
// successively wider rings, accounting for the frame, fixed captions, dots,
// the legend and scale. Unselected labels always stay where the author put them.
export function arrangeLabels(
  m: MapObject,
  items: MapItem[],
  ids?: string[],
  options?: {cards?: boolean; places?: boolean},
) {
  const moving = ids && new Set(ids);
  const copies = new Map<string, {view: Surface; fixed: MapBox[]; q: MapItem}[]>();
  for (const view of labelViews(m, items)) {
    const fixed = [...view.keys, ...view.windows];
    const move = (q: MapItem) => {
      const list = copies.get(q.id) ?? [];
      list.push({view, fixed, q});
      copies.set(q.id, list);
    };
    for (const q of view.items) {
      const allowed = !moving || moving.has(q.id);
      const name = placeItem(q);
      if (name) {
        if (options?.places && allowed) move(name);
        else fixed.push(labelBox(name));
      }
      if (q.pin?.windRose && view.map.windStyle) fixed.push(windLayout(view.map.windStyle, q.pin.windRose, q).box);
      if (q.pin?.pie && view.map.pieStyle) fixed.push(pieBounds(view.map.pieStyle, q.pin.pie, q));
      if (printable(q)) {
        if (!options?.places && allowed && (!q.row.card || options?.cards)) move(q);
        else fixed.push(occupiedLabelBox(q));
        // A short name must leave room for the leader leaving its pin.
        if (options?.places && q.row.leader !== false && (q.row.card || q.row.leader)) {
          const span = Math.hypot(q.dx, q.dy),
            r = q.size * 0.17;
          for (let d = q.size * 0.5; d < Math.min(span, q.size * 3); d += r * 2)
            fixed.push({x: q.x + (q.dx * d) / span - r, y: q.y + (q.dy * d) / span - r, width: r * 2, height: r * 2});
        }
      }
      const r = q.pin?.area ? 0 : (q.row.radius ?? 0);
      if (r > 0) fixed.push({x: q.x - r, y: q.y - r, width: r * 2, height: r * 2});
    }
  }
  const targets = [...copies.values()].map(([a]) => a.q);
  const assigned = new Map<string, LabelChange>();
  // Schedule crowded areas first; resolve ties in authored order.
  const crowd = new Map(
    targets.map((a) => [a, targets.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.size * 2).length]),
  );
  targets.sort((a, b) => crowd.get(b)! - crowd.get(a)!);
  for (const q of targets) {
    const {x, y, size: s} = q;
    const placements = copies.get(q.id)!;
    const translated = (b: MapBox, p: MapItem) => (p === q ? b : {...b, x: b.x + (p.x - x), y: b.y + (p.y - y)});
    let candidate = occupiedLabelBox(q);
    const {width, height} = candidate;
    const ax = q.pin?.readout ? candidate.x + width / 2 - x - q.dx : 0,
      ay = q.pin?.readout ? candidate.y + height / 2 - y - q.dy : 0;
    let best = Infinity;
    for (let i = 0; i <= 80; i++) {
      const ring = Math.ceil(i / 16);
      const angle = ((i - 1) * Math.PI) / 8;
      const mx = Math.cos(angle),
        my = Math.sin(angle);
      const extra = (q.pin?.area ? 0 : (q.row.radius ?? 0)) + s * ((q.row.card ? 1.2 : 0.32) + (ring - 1) * 0.88);
      const dx = i ? (width * 0.5 + extra) * mx : 0,
        dy = i ? (height * 0.5 + extra) * my : 0;
      const b = {x: x + dx - width * 0.5, y: y + dy - height * 0.5, width, height};
      if (q.row.card && Math.abs(dx) < width / 2 + s * 0.7 && Math.abs(dy) < height / 2 + s * 0.7) continue;
      let penalty = Math.hypot(dx, dy) / s;
      for (const copy of placements) {
        const placed = translated(b, copy.q);
        penalty += (overflow(copy.view, placed) * 50) / s;
        if (penalty >= best) break;
        for (const other of copy.fixed) {
          const area = overlap(placed, other);
          if (area > 0) penalty += 8 + (area / (s * s)) * 50;
          if (penalty >= best) break;
        }
      }
      if (penalty < best) {
        best = penalty;
        candidate = b;
      }
      if (!best) break;
    }
    for (const copy of placements) copy.fixed.push(translated(candidate, copy.q));
    const dx = mapRound(candidate.x + width / 2 - x - ax),
      dy = mapRound(candidate.y + height / 2 - y - ay);
    assigned.set(q.id, {dx, dy, leader: q.row.card || Math.hypot(dx, dy) > s * 1.02 ? true : undefined});
  }
  if (options?.places)
    return updatePlaces(m, [...assigned.keys()], (p, id) => {
      const {dx, dy} = assigned.get(id)!;
      return p.placeLabel && {...p.placeLabel, dx, dy};
    });
  return changeLabels(m, [...assigned.keys()], (id) => assigned.get(id)!);
}
