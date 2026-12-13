import {withTextOrigin} from "../print/text-source.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {EnergyCarrier, EnergyLevel, EnergyLevelsMark, EnergyTransition} from "./energy-types.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
export {arcPosition} from "../earth/orbit-geometry.js";

export function energyState(l: EnergyLevel) {
  return l.state ?? (l.n ? withTextOrigin(l, {text: "*n*=" + l.n}, "state") : undefined);
}
export function levelRange(m: EnergyLevelsMark, i: number) {
  const {levels, height} = m,
    y = levels[i].y;
  const above = levels[i - 1]?.y,
    below = levels[i + 1]?.y;
  return {
    min: above === undefined ? 0 : above + Math.min(1, (y - above) / 2),
    max: below === undefined ? height - (m.radial ? Math.min(1, height - y) : 0) : below - Math.min(1, (below - y) / 2),
  };
}
export function transitionAngle(m: EnergyLevelsMark, t: EnergyTransition) {
  const {start = 0, sweep = 90} = m.radial ?? {};
  return t.angle ?? start + sweep / 2;
}
export function energyLayout(m: EnergyLevelsMark) {
  const {levels, width, height, radial} = m;
  const center = {x: 0, y: height},
    start = radial?.start ?? 0,
    sweep = radial?.sweep ?? 90;
  const byId = new Map(levels.map((l) => [l.id, l]));
  for (const list of [levels, m.bands, m.transitions])
    if (list && new Set(list.map((r) => r.id)).size !== list.length) throw new TypeError("Duplicate energy diagram ID");
  const get = (id: string) => {
    const l = byId.get(id);
    if (!l) throw new TypeError("Unknown energy level: " + id);
    return l;
  };
  if (radial && m.bands?.length) throw new TypeError("Energy bands require linear levels");
  const rows = levels.map((l, i) => {
    if (l.y < 0 || l.y > height || (radial && l.y === height) || (i > 0 && l.y <= levels[i - 1].y))
      throw new RangeError("Energy levels must run from top to bottom within the axis");
    const radius = height - l.y;
    const a = radial ? offsetPoint(center, start + sweep, radius) : {x: l.start ?? 0, y: l.step?.y ?? l.y};
    const b = radial ? offsetPoint(center, start, radius) : {x: l.end ?? width, y: l.y};
    if (!radial && a.x >= b.x) throw new RangeError("Energy level needs positive width");
    return {a, b, radius, y: l.y};
  });
  const bands = (m.bands ?? []).map((b) => {
    const at = get(b.level).y;
    const y = b.side === "above" ? at - b.height : at;
    const radius = b.radius ?? (m.fontSize ?? 26) * 0.16;
    const carriers = (b.carriers ?? []).map((f) => ({
      x: b.x + b.width * f,
      y: at + (b.side === "above" ? -1 : 1) * (radius + 1.4),
    }));
    return {at, y, radius, center: {x: b.x + b.width / 2, y: y + b.height / 2}, carriers};
  });
  const carrier = (ref: EnergyCarrier, level: string) => {
    const i = m.bands?.findIndex((b) => b.id === ref.band && b.level === level) ?? -1;
    const point = bands[i]?.carriers[ref.index];
    if (!point) throw new TypeError("Unknown carrier at energy level " + level + ": " + ref.band);
    return point;
  };
  function line(t: EnergyTransition) {
    if (t.from === t.to) throw new RangeError("An energy transition needs distinct levels");
    const angle = transitionAngle(m, t);
    const on = (l: EnergyLevel, ref?: EnergyCarrier) =>
      radial ? offsetPoint(center, angle, height - l.y) : {x: ref ? carrier(ref, l.id).x : (t.x ?? width / 2), y: l.y};
    const from = on(get(t.from), t.fromCarrier),
      to = on(get(t.to), t.toCarrier),
      mid = between(from, to),
      length = Math.hypot(from.x - to.x, from.y - to.y);
    let labelDy = 0;
    if (!radial && t.label && t.label.dy === undefined) {
      const stops = levels.map((l) => l.y).filter((y) => y >= Math.min(from.y, to.y) && y <= Math.max(from.y, to.y));
      const gap = (t.label.fontSize ?? m.fontSize ?? 26) * 0.55;
      let best = Infinity;
      for (let i = 1; i < stops.length; i++) {
        const a = stops[i - 1],
          b = stops[i];
        const position = Math.min(b - gap, Math.max(a + gap, mid.y));
        if (b - a >= 2 * gap && Math.abs(position - mid.y) < best) {
          labelDy = position - mid.y;
          best = Math.abs(labelDy);
        }
      }
    }
    const direction = directionOf(from, to);
    const q = t.photon,
      fs = m.fontSize ?? 26;
    const anchor = between(from, to, q?.at ?? 0.5);
    const angle0 = q?.angle ?? 0;
    const tail = offsetPoint(anchor, angle0, (q?.gap ?? fs * 0.23) + (q?.incoming ? (q?.length ?? fs * 1.4) : 0));
    const direction0 = angle0 + (q?.incoming ? 180 : 0);
    const tip = offsetPoint(tail, direction0, q?.length ?? fs * 1.4);
    return {from, to, angle, mid, direction, length, labelDy, photon: {anchor, tail, tip, direction: direction0}};
  }
  const transitions = (m.transitions ?? []).map(line);
  return {center, start, sweep, get, rows, transitions, bands};
}

/** Unwrap a pointer angle onto the drawn arc and clamp to its nearest end. */
export function nearestLevel(m: EnergyLevelsMark, point: DiagramPoint, exclude: string) {
  const y = m.radial ? m.height - Math.hypot(point.x, point.y - m.height) : point.y;
  return m.levels.reduce(
    (best, l) => (l.id !== exclude && (!best || Math.abs(l.y - y) < Math.abs(best.y - y)) ? l : best),
    undefined as EnergyLevel | undefined,
  );
}
