import type {LayerBounds, LayerBox} from "../workspace/layer-geometry.js";
export type GuideAxis = "x" | "y";
export type RulerGuide = {axis: GuideAxis; at: number};
export type RulerState = {visible: boolean; locked: boolean; lines: RulerGuide[]};
export const emptyRulers = (): RulerState => ({visible: false, locked: false, lines: []});
const round = (x: number) => Math.round(x * 1000) / 1000;
export function readRulers(raw: unknown): RulerState {
  const q = raw as Partial<RulerState> | null;
  const result = emptyRulers();
  if (q?.visible === true) result.visible = true;
  if (q?.locked === true) result.locked = true;
  if (Array.isArray(q?.lines))
    for (const line of q.lines) {
      if ((line?.axis === "x" || line?.axis === "y") && Number.isFinite(line.at))
        result.lines.push({axis: line.axis, at: round(line.at)});
    }
  return result;
}
export function editRuler(lines: RulerGuide[], index: number, line?: RulerGuide) {
  const kept = lines.filter((_, i) => i !== index);
  if (!line || !Number.isFinite(line.at)) return kept;
  const at = round(line.at);
  if (kept.some((g) => g.axis === line.axis && g.at === at)) return kept;
  kept.splice(index < 0 ? kept.length : index, 0, {axis: line.axis, at});
  return kept;
}
/** Choose 1,2,5 multiples of powers of ten so the labels stay legible when zoomed out. */
export function rulerTicks(origin: number, size: number, z: number) {
  const min = 58 / z;
  const unit = 10 ** Math.floor(Math.log10(min));
  const step = [1, 2, 5, 10].find((v) => v * unit >= min)! * unit;
  const count = step * z >= 86 ? 10 : 5;
  const d = step / count;
  const first = Math.ceil(-origin / (z * d));
  const last = Math.floor((size - origin) / (z * d));
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return [];
  const ticks = [];
  for (let i = first; i <= last; i++) {
    const at = round(i * d);
    ticks.push({at, major: i % count === 0, half: (i * 2) % count === 0, screen: Math.round(origin + at * z) + 0.5});
  }
  return ticks;
}
export function rulerPosition(
  axis: GuideAxis,
  value: number,
  z: number,
  art: LayerBox,
  bounds: LayerBounds,
  shift = false,
  precise = false,
) {
  if (precise) return round(value);
  if (shift) return Math.round(value / 10) * 10;
  let best = 5 / z,
    chosen = Math.round(value);
  const size = axis === "x" ? "w" : "h";
  function visit(b: LayerBox) {
    for (const f of [0, 0.5, 1]) {
      const v = b[axis] + b[size] * f,
        dist = Math.abs(v - value);
      if (dist < best) {
        chosen = v;
        best = dist;
      }
    }
  }
  visit(art);
  for (const b of bounds.values()) visit(b);
  return round(chosen);
}
export function closestRuler(lines: readonly RulerGuide[], axis: GuideAxis, anchors: number[], z: number) {
  let best = 4 / z,
    match: {at: number; delta: number} | undefined;
  for (const {axis: key, at} of lines)
    if (axis === key)
      for (const v of anchors) {
        const delta = at - v;
        if (Math.abs(delta) < best) {
          best = Math.abs(delta);
          match = {at, delta};
        }
      }
  return match;
}
