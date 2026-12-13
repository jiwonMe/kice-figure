import {withTextOrigin} from "../print/text-source.js";
import {degrees, rad} from "../earth/orbit-geometry.js";
import type {RadialDiagramMark, RadialSlice, CycleArrows} from "./radial-types.js";
import {xy} from "../graphics/projected.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export const radialPoint = (r: number, a: number) => ({x: r * Math.sin(a * rad), y: -r * Math.cos(a * rad)});
export const radialAngle = (p: DiagramPoint) => degrees(Math.atan2(p.x, -p.y) / rad);
export const signedTurn = (from: number, to: number) => degrees(to - from + 180) - 180;
export function circleArc(r: number, start: number, sweep: number, join = false): string {
  const end = start + sweep;
  const move = join ? "" : "M" + xy(radialPoint(r, start));
  if (r <= 0 || !sweep) return move;
  const arc = (a: number, delta: number) =>
    "A" + [r, r, 0, Number(Math.abs(delta) > 180), Number(delta > 0)] + "," + xy(radialPoint(r, a));
  if (Math.abs(sweep) >= 359.999999) return move + arc(start + sweep / 2, sweep / 2) + arc(end, sweep / 2);
  return move + arc(end, sweep);
}
export function annularPath(inner: number, outer: number, start: number, sweep: number) {
  const rim = circleArc(outer, start, sweep);
  if (Math.abs(sweep) >= 359.999999)
    return rim + "Z" + (inner > 0 ? circleArc(inner, start + sweep, -sweep) + "Z" : "");
  return rim + "L" + xy(radialPoint(inner, start + sweep)) + circleArc(inner, start + sweep, -sweep, true) + "Z";
}
export function radialText(s: RadialSlice, total: number): OffsetLabel | undefined {
  const label = s.label;
  if (!label?.percent) return label;
  const percent = "(" + Number(((s.value / total) * 100).toFixed(1)) + "%)";
  return withTextOrigin(label, {
    ...label,
    text: label.text + (label.text && label.percent === "below" ? "\n" : "") + percent,
  });
}
function cycleRibbon(cycle: CycleArrows, r: number, begin: number, sweep: number) {
  const sign = cycle.reverse ? -1 : 1,
    from = cycle.reverse ? begin + sweep : begin;
  const w = Math.min(cycle.width ?? 0.154 * r, r * 0.94),
    mid = r - w / 2;
  const head = Math.min(sweep * 0.76, (cycle.headSize ?? w * 2.36) / mid / rad);
  const cap = Math.min(mid, (cycle.headWidth ?? w * 2.93) / 2);
  const stem = (sweep - head) * sign,
    base = from + stem;
  const line = (radius: number, at: number) => "L" + xy(radialPoint(radius, at));
  return (
    circleArc(r, from, stem) +
    line(mid + cap, base) +
    line(mid, from + sign * sweep) +
    line(mid - cap, base) +
    line(r - w, base) +
    circleArc(r - w, base, -stem, true) +
    "Z"
  );
}
export function radialLayout(m: RadialDiagramMark) {
  const fs = m.fontSize ?? 23,
    sw = m.strokeWidth ?? 1.23,
    r = m.radius;
  const start = m.start ?? 0,
    sweep = m.sweep ?? 360;
  const hole = r * (m.hole ?? (m.cycle ? 0.46 : 0));
  const total = m.bands.reduce((sum, v) => sum + (v.weight ?? 1), 0);
  let cursor = hole;
  const bands = m.bands.map((band, i) => {
    const inner = cursor;
    cursor += ((r - hole) * (band.weight ?? 1)) / total;
    const outer = i === m.bands.length - 1 ? r : cursor;
    const sum = band.slices.reduce((s, q) => s + q.value, 0);
    let angle = start;
    const slices = band.slices.map((s, j) => {
      const begin = angle;
      angle += (s.value / sum) * sweep;
      const end = j === band.slices.length - 1 ? start + sweep : angle;
      const span = end - begin,
        midAngle = (begin + end) / 2;
      const at = begin + span * (s.label?.at ?? 0.5);
      const anchor = radialPoint(inner + (outer - inner) * (s.label?.depth ?? 0.5), at);
      const path = annularPath(inner, outer, begin, span);
      const ribbon = i === 0 && m.cycle && hole > 0 ? cycleRibbon(m.cycle, hole, begin, span) : undefined;
      return {
        s,
        i,
        j,
        begin,
        end,
        span,
        midAngle,
        path,
        ribbon,
        inner,
        outer,
        anchor,
        mid: radialPoint((outer + inner) / 2, midAngle),
        label: radialText(s, sum),
        share: s.value / sum,
      };
    });
    return {band, i, slices, sum, inner, outer, thickness: outer - inner};
  });
  const guides = (m.guides ?? []).map((q, i) => {
    const radius = Math.max(0.01, r + q.offset),
      angle = q.start + q.sweep;
    const end = radialPoint(radius, angle),
      begin = radialPoint(radius, q.start),
      mid = radialPoint(radius, q.start + q.sweep * 0.5);
    const d = circleArc(radius, q.start, q.sweep);
    return {q, i, radius, d, begin, end, mid, anchor: q.dot ? end : mid};
  });
  return {fs, sw, r, start, sweep, hole, total, bands, guides};
}
