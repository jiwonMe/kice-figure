import type {LinearGradient} from "vega";
import type {IntervalStripMark, StripEnd} from "./strip-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {stripLayout} from "./strip-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {dimensionArrow} from "../graphics/diagram-dimension.js";
import {ellipse, polyline, xy} from "../graphics/projected.js";
function shade(color: string, highlight: string): LinearGradient {
  return {
    gradient: "linear",
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 1,
    stops: [
      {offset: 0, color},
      {offset: 0.286, color: highlight},
      {offset: 1, color},
    ],
  };
}
function helix(p: DiagramPainter, q: StripEnd, base: DiagramPoint, sign: number, h: number) {
  const steps = Math.ceil(q.turns * 2),
    amplitude = (q.height ?? h * 0.74) * 0.46;
  const point = (phase: number, t: number) => {
    const a = phase + Math.PI * t;
    return {x: base.x + (sign * q.length * t) / (2 * q.turns), y: base.y - amplitude * Math.cos(a)};
  };
  for (let i = 0; i < steps; i++)
    for (const side of [1, -1]) {
      const phase = side > 0 ? 0 : Math.PI,
        pts = Array.from({length: 11}, (_, j) => point(phase, Math.min(q.turns * 2, i + j / 10)));
      const w = Math.min(h * 0.104, (q.length / q.turns) * 0.21);
      const d =
        "M" +
        pts.map((t) => xy({x: t.x - w * 0.5, y: t.y})).join("L") +
        "L" +
        pts
          .reverse()
          .map((t) => xy({x: t.x + w * 0.5, y: t.y}))
          .join("L") +
        "Z";
      p.path(d, 0.71, (i % 2 === 0) === (side === 1) ? "#313131" : "#858585");
    }
}
export function intervalStrip(m: IntervalStripMark) {
  const p = new DiagramPainter(m.strokeWidth ?? 0.93);
  const {fs, rows, sites, spans, ladders, center} = stripLayout(m);
  const notes: (() => void)[] = [];
  if (m.envelope) {
    const e = m.envelope;
    p.path(ellipse(center, e.rx, e.ry), e.strokeWidth ?? 1.42);
    notes.push(() => offsetLabel(p, e.label, {x: center.x, y: center.y + e.ry}, fs, 0, fs * 0.8));
  }
  for (const {row, other, positions, spec} of ladders) {
    for (const x of positions) p.path(polyline(row.at(x), other.at(x)), spec.width ?? 1.62);
  }
  for (const row of rows) {
    const {r, style, half, strokeWidth: sw, start, end, labelGap, tip, d, h, at} = row;
    if (r.left) helix(p, r.left, start, -1, h);
    if (style === "axis") {
      const color = r.bands[0].fill ?? "black";
      if (r.head === undefined || r.head > 0) p.arrow(start, end, h, r.head ?? fs * 0.7, (r.head ?? fs * 0.7) * 0.62);
      else p.path(d, h, undefined, color);
    } else {
      for (const {spec: b, d, mid} of row.bands) {
        const fill = b.fill ?? (style === "bar" ? "black" : "white");
        p.path(d, 0, b.highlight ? shade(fill, b.highlight) : fill);
        if (b.label) notes.push(() => offsetLabel(p, b.label, mid, fs));
      }
      if (sw) {
        if (r.bands.some((b) => b.gap)) {
          for (const {d} of row.bands) p.path(d, sw);
        } else {
          p.path(d, sw);
          for (const {spec: b, divider} of row.bands.slice(1)) {
            if (b.divider !== "none")
              p.path(divider, sw, undefined, "black", "butt", b.divider === "dashed" ? [6, 3] : undefined);
          }
        }
      }
      if (tip) p.path(tip, sw, "white");
    }
    if (row.output && r.output) {
      const {start, end, mid} = row.output,
        q = r.output;
      p.arrow(start, end, q.strokeWidth ?? 1.46, q.headSize ?? fs * 0.52, q.headWidth ?? fs * 0.4);
      notes.push(
        () => offsetLabel(p, q.label, mid, fs, 0, -fs * 0.75),
        () => offsetLabel(p, q.target, end, fs, fs * 2.49),
      );
    }
    if (r.right) helix(p, r.right, end, 1, h);
    if (r.label)
      notes.push(() =>
        offsetLabel(
          p,
          r.label,
          style === "axis" ? end : at((row.left + row.right) / 2, half),
          fs,
          style === "axis" ? -fs * 0.8 : 0,
          labelGap,
        ),
      );
  }
  for (const {spec: s, style, sign, a, b, mid, d, depth, length, dy, row} of spans) {
    const sw = s.strokeWidth ?? p.strokeWidth;
    if (style === "dimension") {
      for (const q of [a, b])
        p.path(
          polyline(row.at(q.x, sign * row.half), {x: q.x, y: q.y + sign * (s.extension ?? fs * 0.42)}),
          sw * 0.88,
          undefined,
          "black",
          "butt",
          s.dash,
        );
      const label = s.label;
      const onLine = label && Math.abs(label.dy ?? 0) < (label.fontSize ?? fs) * 0.46;
      const pad = Math.max(0, Math.abs(label?.dx ?? 0));
      if (onLine && pad < length * 0.35) {
        const midX = mid.x + (label.dx ?? 0);
        const half = Math.min(
          (length / 2 - pad) * 0.8,
          (label.fontSize ?? fs) * Math.max(0.5, label.text.length * 0.29),
        );
        p.arrow({x: midX - half, y: mid.y}, a, sw, depth, depth * 0.63);
        p.arrow({x: midX + half, y: mid.y}, b, sw, depth, depth * 0.63);
      } else dimensionArrow(p, a, b, length, undefined, fs, sw, depth);
    } else p.path(d, sw);
    notes.push(() => offsetLabel(p, s.label, mid, fs, 0, dy));
  }
  for (const {spec: s, pos, row, tick, tail, top, bottom, sign, stripes} of sites) {
    for (const stripe of stripes) if (stripe.enabled) p.path(stripe.path, 0, s.reading?.fill ?? "#b3b3b3");
    const {x, y} = pos,
      w = s.strokeWidth ?? p.strokeWidth;
    if (tick) p.path("M" + x + "," + (y - tick / 2) + "v" + tick, w, undefined, "black", "butt", s.dash);
    if (s.radius) p.circle(x, y, s.radius, 0, "black");
    if (s.arrow) {
      const head = s.head ?? fs * 0.43;
      p.arrow(
        {x, y: y + tail},
        {x, y: y + sign * Math.min(Math.abs(tail) * 0.88, Math.max(row.half, s.radius ?? 0, tick / 2) + 1)},
        w,
        head,
        head * 0.65,
      );
    }
    notes.push(
      () => offsetLabel(p, s.label, pos, fs, 0, top),
      () => offsetLabel(p, s.caption, pos, fs, 0, bottom),
    );
  }
  for (const note of notes) note();
  p.annotate(m.annotations);
  return p.group(m);
}
