import {mapRound} from "./map-edit.js";
import {mapCardLayout} from "./coordinate-label.js";
import {
  changeLabels,
  labelBox,
  legendBox,
  occupiedLabelBox,
  scaleBox,
  type MapBox,
  type MapItem,
} from "./map-labels.js";
import {categoryKey} from "./categories/key.js";
import {placeItem} from "./place-label.js";
import type {MapObject} from "./map-places.js";

/** Actual printed bounds, including a hanging badge. The editing grip still
 * belongs on the frame of the card, not the edge of its number. */
export function cardFootprint(q: MapItem): MapBox {
  const b = occupiedLabelBox(q);
  const c = q.row.card;
  if (!c) return b;
  const sw = (c.strokeWidth ?? 1) / 2;
  const {badge} = mapCardLayout(c, q.row.label ?? "", q.size, q.pin);
  const x = b.x - sw,
    y = b.y - sw,
    w = b.width + 2 * sw,
    h = b.height + 2 * sw;
  if (!badge) return {x, y, width: w, height: h};
  const bx = q.x + q.dx + badge.x,
    by = q.y + q.dy + badge.y;
  const lo = Math.min(x, bx - badge.r),
    hi = Math.min(y, by - badge.r);
  return {x: lo, y: hi, width: Math.max(x + w, bx + badge.r) - lo, height: Math.max(y + h, by + badge.r) - hi};
}

const sides = ["left", "right", "top", "bottom"] as const;
type Side = (typeof sides)[number];
export type CardPlacement = "columns" | "rows" | "around" | Side;
export type CardPlan = {placement: CardPlacement; outside?: boolean; gap?: number};
type Entry = {q: MapItem; b: MapBox};
const vertical = (s: Side) => s === "left" || s === "right";
const reverse = (s: Side) => s === "left" || s === "top";
function groups(items: Entry[], m: MapObject, placement: CardPlacement, gap: number) {
  const bins: Record<Side, Entry[]> = {left: [], right: [], top: [], bottom: []};
  if (placement === "columns" || placement === "rows") {
    const [a, b]: Side[] = placement === "columns" ? ["left", "right"] : ["top", "bottom"];
    const v = vertical(a),
      axis = v ? "x" : "y",
      length = v ? m.height : m.width,
      span = v ? m.width : m.height;
    const sorted = [...items].sort((x, y) => x.q[axis] - y.q[axis]);
    // The smallest sum of leader lengths favours the nearest edge. Overflow
    // costs extra so a tall note doesn't force all cards into a single stack.
    const sums = [0];
    let value = 0;
    for (const {b, q} of sorted) {
      sums.push(sums.at(-1)! + (v ? b.height : b.width) + gap);
      value += span - q[axis];
    }
    let best = Infinity,
      cut = 0;
    for (let i = 0; i <= sorted.length; i++) {
      const lo = sums[i] - gap,
        hi = sums.at(-1)! - sums[i] - gap;
      const score = value + Math.abs(lo - hi) * 0.28 + Math.max(0, lo - length, hi - length) * 3;
      if (score < best) {
        cut = i;
        best = score;
      }
      if (i < sorted.length) value += 2 * sorted[i].q[axis] - span;
    }
    bins[a] = sorted.slice(0, cut);
    bins[b] = sorted.slice(cut);
  } else if (placement === "around") {
    const totals = {left: 0, right: 0, top: 0, bottom: 0};
    const distances = ({q}: Entry) => ({left: q.x, right: m.width - q.x, top: q.y, bottom: m.height - q.y});
    // Reserve space first for sites with only one clearly close edge.
    const priority = (a: Entry) => {
      const [d, e] = Object.values(distances(a)).sort((x, y) => x - y);
      return e - d;
    };
    for (const entry of [...items].sort((a, b) => priority(b) - priority(a))) {
      const cost = (side: Side) => {
        const v = vertical(side);
        const span = v ? m.height : m.width;
        const len = v ? entry.b.height : entry.b.width;
        return distances(entry)[side] + totals[side] * 0.23 + Math.max(0, totals[side] + len - span) * 2.5;
      };
      const side = [...sides].sort((a, b) => cost(a) - cost(b))[0];
      bins[side].push(entry);
      totals[side] += (vertical(side) ? entry.b.height : entry.b.width) + gap;
    }
  } else bins[placement] = items;
  return bins;
}

function near(a: MapBox, b: MapBox, pad: number) {
  return (
    a.x < b.x + b.width + pad && a.x + a.width + pad > b.x && a.y < b.y + b.height + pad && a.y + a.height + pad > b.y
  );
}

/** Assign ordered, non-overlapping stacks in paper coordinates. Never change
 * geographic anchors, hand-written text, badge order or saved attachments. */
export function planCards(m: MapObject, items: MapItem[], ids: string[], style: CardPlan): MapObject {
  const selected = new Set(ids);
  const entries = items.filter((q) => q.row.card && selected.has(q.id)).map((q) => ({q, b: cardFootprint(q)}));
  if (!entries.length) return m;
  const fs = Math.max(...entries.map((e) => e.q.size));
  const gap = Math.max(0, style.gap ?? fs * 0.65);
  const fixed: MapBox[] = [];
  for (const q of items) {
    const name = placeItem(q);
    if (name) fixed.push(labelBox(name));
    if (!selected.has(q.id) || !q.row.card)
      if (q.row.label || q.row.card || q.pin?.readout) fixed.push(cardFootprint(q));
    if (q.pin || q.row.card || q.row.radius) {
      const r = Math.max(q.row.radius ?? 0, q.size * 0.36);
      fixed.push({x: q.x - r, y: q.y - r, width: 2 * r, height: 2 * r});
    }
  }
  for (const b of [categoryKey(m)?.box, scaleBox(m), legendBox(m)]) if (b) fixed.push(b);
  if (m.type === "worldMap") fixed.push(...(m.enlargements ?? []));
  else if (m.districtView) fixed.push(m.districtView);
  const bins = groups(entries, m, style.placement, gap);
  const moved = new Map<string, {dx: number; dy: number}>();
  for (const side of sides) {
    const list = bins[side];
    if (!list.length) continue;
    const v = vertical(side),
      rev = reverse(side);
    const along = v ? "y" : "x",
      cross = v ? "x" : "y";
    const breadth = v ? "width" : "height",
      length = v ? "height" : "width";
    const span = m[length],
      edge = rev ? 0 : m[breadth],
      sign = rev ? -1 : 1;
    list.sort((a, b) => a.q[along] - b.q[along]);
    const total = list.reduce((n, e) => n + e.b[length], 0) + gap * (list.length - 1);
    const spare = Math.max(0, span - total);
    const step = list.length > 1 ? spare / (list.length - 1) : 0;
    let pos = list.length === 1 ? Math.min(spare, Math.max(0, list[0].q[along] - total / 2)) : 0;
    if (total > span) pos = (span - total) / 2;
    const reach = style.outside ? -gap : Math.min(m[breadth] * 0.21, Math.min(...list.map((e) => e.b[breadth])) * 0.27);
    const lane = list.map(({q, b}) => {
      const rect = {...b, [along]: pos, [cross]: edge - sign * reach - (rev ? b[breadth] : 0)};
      pos += b[length] + gap + step;
      return {q, b, rect};
    });
    // Move the entire lane to the nearest clear position. One pass over the
    // intervals in travel order also handles several fixed cards side by side.
    let offset = 0;
    const pad = Math.max(0.02, Math.min(gap, fs * 0.45));
    const obstacles = [...fixed].sort((a, b) => sign * (a[cross] - b[cross]) + (rev ? 0 : a[breadth] - b[breadth]));
    for (const other of obstacles) {
      for (const {rect} of lane) {
        const shifted = {...rect, [cross]: rect[cross] + sign * offset};
        if (!near(shifted, other, pad)) continue;
        offset = Math.max(
          offset,
          rev ? rect[cross] + rect[breadth] - other[cross] + pad : other[cross] + other[breadth] - rect[cross] + pad,
        );
      }
    }
    for (const {q, b, rect} of lane) {
      rect[cross] += sign * offset;
      moved.set(q.id, {dx: mapRound(q.dx + rect.x - b.x), dy: mapRound(q.dy + rect.y - b.y)});
      fixed.push(rect);
    }
  }
  return changeLabels(m, [...moved.keys()], (id) => moved.get(id)!);
}
