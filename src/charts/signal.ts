import {paintSeriesKey} from "./series-key.js";
import {signalKeys} from "./signal-legend.js";
import {paintTraceFill} from "./signal-shading.js";
import {paintSignalCaption} from "./signal-highlight.js";
import {readingLabel} from "./readings.js";
import {axisBreak} from "./state.js";
import {signalLayout} from "./signal-geometry.js";
import {paintInset, tracePoint} from "./signal-inset.js";
import type {SignalPlotMark} from "./signal-types.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {drawGrid} from "../graphics/diagram-grid.js";
import {diagramGuide} from "../graphics/diagram-guides.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {polyline} from "../graphics/projected.js";

export function signalPlot(m: SignalPlotMark) {
  const layout = signalLayout(m);
  const {fs, axes, rect, bands, traces, project, origin, y0, guides} = layout;
  const p = new DiagramPainter(m.strokeWidth ?? 2.55);
  const captions = layout.cuts.size ? new DiagramPainter(p.strokeWidth) : p;
  for (const {band, x, y, width, height} of bands) p.rect(x, y, width, height, 0, band.fill ?? "#dadada");
  for (const {series, branches, transform} of traces)
    if (series.fill)
      paintTraceFill(
        p,
        series,
        branches,
        transform.y.position(series.baseline ?? transform.y0),
        transform.y.unit,
        rect,
      );
  drawGrid(p, m.grid, project);
  if (m.frame) p.rect(rect.x, rect.y, rect.width, rect.height, m.xAxis.strokeWidth ?? 1.08);
  for (const [tick, {hits, from, to}] of layout.readings) {
    const {strokeWidth = 0.91, dash = [4.5, 3], project} = tick.reading!;
    if (hits.length) p.path(polyline(from, to), strokeWidth, undefined, "black", undefined, dash);
    if (project)
      for (const {point, other} of hits)
        p.path(polyline(point, other), strokeWidth, undefined, "black", undefined, dash);
  }
  for (const {points} of traces) {
    for (const [i, {knot: k, point, footX, footY}] of points.entries()) {
      if (i && k.breakBefore && k.breakDash)
        p.path(polyline(points[i - 1].point, point), k.breakWidth ?? 0.92, undefined, "black", undefined, k.breakDash);
      for (const [q, foot, h] of [
        [k.xGuide, footX, true],
        [k.yGuide, footY, false],
      ] as const) {
        if (!q) continue;
        p.path(
          q.fromAxis ? polyline(foot, point) : polyline(point, foot),
          q.strokeWidth ?? 0.91,
          undefined,
          "black",
          undefined,
          q.dash ?? [4.5, 3],
        );
        offsetLabel(captions, q.label, foot, fs, h ? 0 : -fs * 0.74, h ? fs * 0.76 : 0);
      }
    }
  }
  for (const {axis: a, horizontal: h, source, tip, ticks, at, sign, aux} of axes) {
    if (a.hidden) continue;
    const width = a.strokeWidth ?? 1.08,
      head = a.headSize ?? fs * 0.56;
    if (a.arrow ?? (!m.frame && !aux)) p.arrow(source, tip, width, head, head * 0.63);
    else if (!m.frame || ("offset" in a && a.offset)) p.path(polyline(source, tip), width);
    if (a.breakAt !== undefined && a.breakStyle !== "across")
      axisBreak(p, at(a.breakAt), h, a.breakSize ?? fs * 0.47, width, a.breakStyle);
    for (const {tick: t, point: q, mirror} of ticks) {
      const length = t.length ?? a.tickLength ?? fs * 0.36;
      const start = t.side === "positive" ? 0 : t.side === "negative" ? -length : -length / 2;
      const draw = (point: typeof q, direction: number) => {
        const pt = (u: number) => ({x: point.x + (h ? 0 : u * direction), y: point.y + (h ? -u * direction : 0)});
        if (length) p.path(polyline(pt(start), pt(start + length)), a.tickWidth ?? 0.98);
      };
      draw(q, 1);
      if (mirror) draw(mirror, -1);
      offsetLabel(captions, readingLabel(t), q, fs, h ? 0 : -sign * fs * 0.77, h ? sign * fs * 0.71 : 0);
    }
    offsetLabel(captions, a.title, tip, fs, h ? -fs * 0.62 : -sign * fs * 0.87, h ? sign * fs * 0.82 : fs * 0.43);
  }
  offsetLabel(captions, m.origin, origin, fs, -fs * 0.54, fs * 0.64);
  for (const {guide, a, b} of guides) diagramGuide(p, guide, a, b, fs);
  for (const {series: s, points, d, label, steps} of traces) {
    if (s.kind !== "curve" || !s.markersOnly)
      p.path(d, s.strokeWidth ?? p.strokeWidth, undefined, s.stroke ?? "black", "butt", s.dash);
    for (const {point: q, knot: k} of points) {
      tracePoint(captions, q, s, k.dot, k.dotFill);
      paintSignalCaption(captions, q, k, fs);
    }
    if (steps)
      for (const {item, mid} of steps.intervals) {
        offsetLabel(captions, item.label, project(mid.x, mid.y), fs, 0, -fs * 0.74);
        offsetLabel(captions, item.tick, project(item.end, y0), fs, 0, fs * 0.71);
      }
    offsetLabel(captions, s.label, label, fs, fs * 0.6, 0);
  }
  for (const [tick, {hits}] of layout.readings)
    for (const hit of hits) {
      if (tick.reading?.dot) tracePoint(captions, hit.point, hit.series, tick.reading.dot);
      if (hit.marker) offsetLabel(captions, hit.marker, hit.point, fs, 0, -fs * 0.77);
      if (hit.label) offsetLabel(captions, hit.label, hit.other, fs, hit.dx, hit.dy);
    }
  for (const {band, center} of bands) offsetLabel(captions, band.label, center, fs);
  for (const {mask, edges} of layout.cuts.values()) {
    p.path(mask, 0, "white");
    p.path(edges, fs * 0.039);
  }
  if (captions !== p) p.marks.push(...captions.marks);
  for (const window of layout.insets) paintInset(p, layout, window);
  paintSeriesKey(p, signalKeys(m), m.legend, p.strokeWidth, (s, r, x, y, w) => {
    if (s.kind !== "curve" || !s.markersOnly)
      p.line(x, y, x + w, y, s.strokeWidth ?? p.strokeWidth, s.stroke ?? "black", s.dash);
    if (r) tracePoint(p, {x: x + w / 2, y}, s, r);
  });
  p.annotate(m.annotations, 1);
  return p.group(m);
}
