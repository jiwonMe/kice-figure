import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {polyline} from "../graphics/projected.js";
import {withTextOrigin} from "../print/text-source.js";
import {seriesMarker, paintSeriesKey} from "./series-key.js";
import {radarLayout} from "./radar-geometry.js";
import type {RadarChartMark as Chart} from "./radar-types.js";

export function radarChart(m: Chart) {
  const {fs, sw, scale, tickSize, spokes, axisLine, ticks, traces, keys} = radarLayout(m);
  const p = new DiagramPainter(sw);
  const axis = m.axis;
  const grid = m.gridWidth ?? sw * 0.7;
  if (grid) for (const t of ticks) if (t.ring) p.path(t.ring, grid, undefined, "#333333", "butt", m.gridDash);
  for (const q of spokes) {
    const size = m.headSize ?? fs * 0.61;
    if (m.arrow) p.arrow({x: 0, y: 0}, q.tip, sw, size, size * 0.62);
    else p.line(0, 0, q.tip.x, q.tip.y, sw);
  }
  if (!axis.hidden && axis.tickLength !== 0)
    for (const t of ticks) for (const [a, b] of t.marks) p.path(polyline(a, b), sw * 0.87);
  for (const {s, style, d, closed} of traces)
    if (d) p.path(d, style.strokeWidth, closed ? s.fill : undefined, style.stroke, "butt", style.dash);
  for (const {s, style, samples, anchor} of traces) {
    for (const q of samples) {
      if (!q) continue;
      const n = samples.length,
        isolated = !samples[(q.i + n - 1) % n] && !samples[(q.i + 1) % n];
      seriesMarker(p, q.x, q.y, isolated && !style.radius ? {...style, radius: fs * 0.15} : style);
      if (s.showValues) {
        const point = spokes[q.i].at(q.distance, fs * 0.74 + style.radius);
        p.text(point.x, point.y, String(q.value), {fontSize: fs * 0.78, haloWidth: sw * 2.3}, s.values, q.i);
      }
    }
    if (anchor) offsetLabel(p, s.label, anchor, fs, fs * 2, -fs * 1.6, 0);
  }
  if (!axis.hidden) {
    const labels = axis.labels ?? withTextOrigin(axis, {}, "labels");
    const style = {fontSize: tickSize, haloWidth: m.tickHalo ?? sw * 2.25};
    for (const t of ticks)
      if (t.label) {
        p.text(t.labelAt.x, t.labelAt.y, t.label, style, labels, String(t.value));
        if (t.value === scale.max && m.repeatMaximum)
          for (const q of spokes) {
            if (q.i === axisLine.i) continue;
            // Opposite lower axes of triangular charts need mirrored number placement.
            const side = Math.sign(q.unit.x) || 1;
            const point = q.at(m.radius + (fs * 0.28) / q.len, side * fs * 0.85);
            p.text(point.x, point.y, t.label, style, labels, String(t.value));
          }
      }
    offsetLabel(p, axis.title, axisLine.end, fs, fs * 1.9, 0);
  }
  for (const q of spokes) offsetLabel(p, q.name, q.tip, fs, q.dx, q.dy);
  paintSeriesKey(p, keys, m.legend, sw, (_, style, x, y, w) => {
    p.line(x, y, x + w, y, style.strokeWidth, style.stroke, style.dash);
    seriesMarker(p, x + w / 2, y, style);
  });
  p.annotate(m.annotations);
  return p.group(m);
}
