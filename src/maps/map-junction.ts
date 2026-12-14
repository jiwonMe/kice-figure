import {fontOf, mapRound, type MapPoint} from "./map-edit.js";
import type {MapObject} from "./map-places.js";
import {changeLabels, occupiedLabelBox, type MapItem} from "./map-labels.js";
import {bareLeader, junctionKey, visibleTips} from "./map-leader.js";

export function canJoinLeaders(items: ReadonlyMap<string, MapItem>, ids: string[]) {
  return (
    ids.length >= 2 &&
    ids.every((id) => {
      const q = items.get(id);
      return q && !q.pin && !q.row.card;
    })
  );
}

/** Start off the line joining two regions. Prefer short, separate branches
 * that clear existing place names, other junctions and the edge of the map. */
export function suggestedJunction(m: MapObject, items: MapItem[], selected: MapItem[]): MapPoint {
  const fs = fontOf(m);
  const center = {
    x: selected.reduce((a, q) => a + q.x, 0) / selected.length,
    y: selected.reduce((a, q) => a + q.y, 0) / selected.length,
  };
  const ids = new Set(selected.map((q) => q.id));
  const others = items.filter((q) => !ids.has(q.id));
  const labels = others
    .filter((q) => !bareLeader(q.row) && (q.row.card || q.row.label || q.pin?.readout))
    .map(occupiedLabelBox);
  const avoid = others.flatMap((q) => (q.row.leaderHub ? [q.row.leaderHub] : []));
  const span = Math.max(...selected.map((q) => Math.hypot(q.x - center.x, q.y - center.y)));
  const bound = (n: number, w: number) =>
    Math.min(Math.max(n, Math.min(fs * 0.66, w / 2)), Math.max(w / 2, w - fs * 0.66));
  let best = {...center},
    cost = Infinity;
  const radius = Math.min(Math.max(m.width, m.height) * 0.45, Math.max(fs * 2.15, span * 1.22));
  for (const k of [1, 1.4, 0.7])
    for (let step = 0; step < 24; step++) {
      const a = (step * Math.PI) / 12;
      const x = bound(center.x + radius * k * Math.sin(a), m.width),
        y = bound(center.y + radius * k * Math.cos(a), m.height);
      const lengths = selected.map((q) => Math.hypot(q.x - x, q.y - y));
      const mean = lengths.reduce((s, t) => s + t, 0) / lengths.length;
      const angles = selected.map((q) => Math.atan2(q.y - y, q.x - x)).sort((a, b) => a - b);
      const separation = Math.min(...angles.map((v, i) => (angles[i + 1] ?? angles[0] + Math.PI * 2) - v));
      let score =
        Math.abs(Math.hypot(x - center.x, y - center.y) - radius) +
        mean * 0.16 +
        (Math.max(...lengths) - Math.min(...lengths)) * 0.5;
      score += fs * 5 * Math.max(0, 0.41 - separation) + Math.max(0, 1.1 * fs - Math.min(...lengths)) * 3;
      if (
        labels.some(
          (b) =>
            x > b.x - fs * 0.5 && x < b.x + b.width + fs * 0.5 && y > b.y - fs * 0.5 && y < b.y + b.height + fs * 0.5,
        )
      )
        score += fs * 5;
      if (avoid.some((q) => Math.hypot(x - q.x, y - q.y) < fs)) score += fs * 6;
      if (score < cost - 1e-6) {
        best = {x, y};
        cost = score;
      }
    }
  return {x: mapRound(best.x), y: mapRound(best.y)};
}
export function joinLeaders(m: MapObject, items: MapItem[], ids: string[]) {
  const byId = new Map(items.map((q) => [q.id, q]));
  if (!canJoinLeaders(byId, ids)) return m;
  const selected = ids.map((id) => byId.get(id)!);
  const hub = suggestedJunction(m, items, selected);
  return changeLabels(m, ids, () => ({
    leader: true,
    leaderStyle: "fork",
    leaderOnly: true,
    leaderCount: 1,
    leaderHub: {...hub},
  }));
}
export function unjoinLeaders(m: MapObject, ids: string[]) {
  return changeLabels(m, ids, () => ({
    leader: undefined,
    leaderOnly: undefined,
    leaderCount: undefined,
    leaderStyle: undefined,
    leaderHub: undefined,
  }));
}
export function junctionOwner(items: ReadonlyMap<string, MapItem>, id: string) {
  const row = items.get(id)?.row;
  const key = row && junctionKey(row);
  if (!key) return;
  for (const q of items.values()) if (junctionKey(q.row) === key && q.row.leaderHub?.label) return q;
  return items.get(id);
}
export function oneJunction(items: ReadonlyMap<string, MapItem>, ids: string[]) {
  const first = ids.length && items.get(ids[0]);
  const key = first && junctionKey(first.row);
  return (
    !!key &&
    ids.every((id) => {
      const q = items.get(id);
      return q && junctionKey(q.row) === key;
    })
  );
}
/** A group can have one visible handle while each participating region keeps its own movable tip. */
export function uniqueJunctions() {
  const seen = new Set<string>();
  return ({row}: MapItem) => {
    const k = junctionKey(row);
    if (!k) return true;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  };
}

/** Draw the grip in the direction of the actual map targets, including moved island tips. */
export function junctionArms(items: MapItem[], paths: {id: string; d: string}[]) {
  const groups = new Map<string, number[]>();
  const byId = new Map(paths.map((p) => [p.id, p.d]));
  for (const q of items) {
    const key = junctionKey(q.row),
      hub = q.row.leaderHub;
    if (!key || !hub) continue;
    const arms = groups.get(key) ?? [];
    const points = visibleTips(q.row, q, byId.get(q.id) ?? "", q.size);
    for (const p of points.length ? points : [q]) arms.push((Math.atan2(p.y - hub.y, p.x - hub.x) * 180) / Math.PI);
    groups.set(key, arms);
  }
  return (q: MapItem) => groups.get(junctionKey(q.row) ?? "");
}
