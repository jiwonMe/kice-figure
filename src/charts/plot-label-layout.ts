import {labelBox, type OffsetLabel} from "../graphics/diagram-label.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {signalLayout} from "./signal-geometry.js";
import type {SignalPlotMark} from "./signal-types.js";
import {middle} from "./signal-window.js";

type Box = Point & {width: number; height: number};
const cross = (a: Box, b: Box, margin: number) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + margin && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + margin;
const bounds = (p: Point, q: Point) => ({
  x: (p.x + q.x) / 2,
  y: (p.y + q.y) / 2,
  width: Math.abs(p.x - q.x),
  height: Math.abs(p.y - q.y),
});
const fixed = (n: number) => +n.toFixed(3);

/** A deliberate layout command. Keep all values, label strings, line
 * styles and attachment points. Only offsets and leader visibility change. */
export function arrangePlotLabels(m: SignalPlotMark, only?: {i: number; j: number}) {
  const out = structuredClone(m),
    layout = signalLayout(m);
  const {fs, rect} = layout;
  const busy: Box[] = [];
  const pad = fs * 0.13;
  const zones: Box[] = [];
  const line = (p: Point, q: Point) => {
    const n = Math.min(80, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / (fs * 0.35)));
    // Very short Bézier subdivisions (notably waves) have no *interior*
    // sample at integer steps. Always cover their midpoint.
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      zones.push({x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, width: pad, height: pad});
    }
  };
  for (const {axis: a, tip, source, horizontal: h, sign, ticks} of layout.axes) {
    if (a.hidden) continue;
    busy.push(bounds(source, tip));
    if (a.title)
      busy.push(labelBox(a.title, tip, fs, h ? -fs * 0.62 : -sign * fs * 0.87, h ? sign * fs * 0.82 : fs * 0.43));
    for (const {tick: t, point: p} of ticks)
      if (t.label) busy.push(labelBox(t.label, p, fs, h ? 0 : -sign * fs * 0.77, h ? sign * fs * 0.71 : 0));
  }
  if (m.origin) busy.push(labelBox(m.origin, layout.origin, fs, -fs * 0.54, fs * 0.64));
  for (const w of layout.insets) {
    busy.push({...w.target, ...middle(w.target)});
    if (!w.v.hideSource) {
      const {x, y, width, height} = w.source;
      for (const n of [0, 1]) {
        busy.push(
          {x: x + n * width, y: y + height / 2, width: 0, height},
          {x: x + width / 2, y: y + n * height, width, height: 0},
        );
      }
    }
    if (w.connector) {
      const {a, b, mid} = w.connector;
      line(a, mid);
      line(mid, b);
    }
  }
  for (const [i, t] of layout.traces.entries()) {
    const s = t.series;
    if (only && s.label) busy.push(labelBox(s.label, t.label, fs, fs * 0.6));
    for (const [j, {point, knot, footX, footY}] of t.points.entries()) {
      if (knot.xGuide) line(point, footX);
      if (knot.yGuide) line(point, footY);
      if (only && (only.i !== i || only.j !== j) && knot.label)
        busy.push(labelBox(knot.label, point, fs, 0, -fs * 0.74));
      const h = knot.highlight;
      if (h) {
        const a = ((h.angle ?? 0) * Math.PI) / 180;
        busy.push({
          x: point.x + (h.dx ?? 0),
          y: point.y + (h.dy ?? 0),
          width: 2 * Math.hypot(h.rx * Math.cos(a), h.ry * Math.sin(a)),
          height: 2 * Math.hypot(h.ry * Math.cos(a), h.rx * Math.sin(a)),
        });
      }
      const d = 2 * (knot.dot ?? (s.kind === "curve" ? s.dot : 0) ?? 0);
      zones.push({...point, width: d, height: d});
    }
    if (s.kind !== "curve" || !s.markersOnly)
      for (const v of t.segments)
        if (v) {
          if (!v.a.out && !v.b.in) line(v.a, v.b);
          else for (let k = 0; k < 8; k++) line(v.at(k / 8), v.at((k + 1) / 8));
        }
  }
  // Bin small pieces of the ink so each candidate checks nearby strokes only.
  const cell = fs * 3;
  const grid = new Map<string, Box[]>();
  const cells = (b: Box, fn: (k: string) => void) => {
    const left = Math.floor((b.x - b.width / 2 - pad) / cell),
      right = Math.floor((b.x + b.width / 2 + pad) / cell);
    const top = Math.floor((b.y - b.height / 2 - pad) / cell),
      bottom = Math.floor((b.y + b.height / 2 + pad) / cell);
    if ((right - left + 1) * (bottom - top + 1) > 500) return;
    for (let i = 0; i <= right - left; i++) for (let j = 0; j <= bottom - top; j++) fn([left + i, top + j].join(","));
  };
  for (const b of zones)
    cells(b, (key) => {
      const a = grid.get(key) ?? [];
      a.push(b);
      grid.set(key, a);
    });
  const position = (label: OffsetLabel, anchor: Point, text: string, dx: number, dy: number) => {
    if (!text) return;
    const box = labelBox({...label, text}, anchor, fs, dx, dy);
    const cost = (b: Box) => {
      let n = 0;
      for (const q of busy) if (cross(q, b, pad)) n += 30;
      const seen = new Set<Box>();
      cells(b, (key) => {
        for (const q of grid.get(key) ?? [])
          if (!seen.has(q) && cross(q, b, pad)) {
            n += 8;
            seen.add(q);
          }
      });
      const outside =
        Math.max(0, rect.x - b.x + b.width / 2, b.x + b.width / 2 - rect.x - rect.width) +
        Math.max(0, rect.y - b.y + b.height / 2, b.y + b.height / 2 - rect.y - rect.height);
      return n + (outside / fs) * 1.2;
    };
    let best = box,
      score = cost(box);
    if (score > 0)
      for (const gap of [0.57, 1.1, 1.8, 2.7, 3.8]) {
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const dx = (box.width / 2 + fs * gap) * Math.cos(a),
            dy = (box.height / 2 + fs * gap) * Math.sin(a);
          const candidate = {...box, x: anchor.x + dx, y: anchor.y + dy, dx, dy};
          const v = cost(candidate) + gap * 0.16 + (Math.hypot(dx - box.dx, dy - box.dy) / fs) * 0.06;
          if (v < score) {
            best = candidate;
            score = v;
          }
        }
        if (score < 1) break;
      }
    busy.push(best);
    if (best !== box) {
      label.dx = fixed(best.dx);
      label.dy = fixed(best.dy);
      if (Math.abs(best.dx) > box.width / 2 + fs * 0.58 || Math.abs(best.dy) > box.height / 2 + fs * 0.58)
        label.leader = true;
    }
  };
  for (const [i, t] of layout.traces.entries()) {
    const s = out.series[i];
    if (only && i !== only.i) continue;
    const entries = s.kind === "curve" ? s.knots : s.kind === "wave" ? s.probes : undefined;
    if (entries)
      for (const [j, q] of entries.entries()) {
        if (only && j !== only.j) continue;
        if (q.label) position(q.label, t.points[j].point, t.points[j].knot.label?.text ?? q.label.text, 0, -fs * 0.74);
      }
    if (!only && s.label) position(s.label, t.label, s.label.text, fs * 0.6, 0);
  }
  return out;
}
