import {DiagramPainter} from "../graphics/diagram.js";
import {labelBox, offsetLabel} from "../graphics/diagram-label.js";
import {withTextOrigin} from "../print/text-source.js";
import {axisBreak} from "./state.js";
import type {BubbleChartMark as Chart} from "./bubble-types.js";
import {bubbleLayout, tickPosition} from "./bubble-geometry.js";
import {printAreaKey} from "./area-key.js";

export function bubbleChart(m: Chart) {
  const {axes, breaks, w, h, fs, sw, circleWidth, tickSize, points, legend, origin, title} = bubbleLayout(m);
  const p = new DiagramPainter(sw);
  if (m.grid !== false) {
    for (const {scale, horizontal} of axes)
      for (const t of scale.ticks) {
        if (!t.major || t.value <= scale.min || t.value >= scale.max) continue;
        const width = m.gridWidth ?? sw * 0.67,
          dash = m.gridDash ?? [4 * sw, 3 * sw];
        if (!width) continue;
        if (horizontal) p.line(t.position, 0, t.position, -h, width, "#484848", dash);
        else p.line(0, t.position, w, t.position, width, "#484848", dash);
      }
  }
  // Clear only the grid under a caption. A label near the first or last
  // tick must not punch a hole in the frame or erase a neighbouring point.
  for (const q of points) {
    const label = q.label;
    if (!label?.knockout || !label.text || label.box || label.circle) continue;
    const b = labelBox(label, q, fs, 0, q.dy);
    p.rect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height, 0, "white");
  }
  if (m.frame !== false) p.rect(0, -h, w, h);
  else p.path("M" + [0, -h] + "V0H" + w);
  for (const {axis: a, scale, horizontal: u, title: t, unit} of axes) {
    if (a.hidden) continue;
    const labels = a.labels ?? withTextOrigin(a, {}, "labels");
    for (const tick of scale.ticks) {
      const v = tick.position;
      const len = a.tickLength ?? 0;
      if (len && tick.value > scale.min && tick.value < scale.max) {
        if (u) p.line(v, 0, v, -len, sw * 0.8);
        else p.line(0, v, len, v, sw * 0.8);
      }
      if (!tick.label) continue;
      const pt = tickPosition(a, u, tick, tickSize);
      p.text(pt.x, pt.y, tick.label, {fontSize: tickSize, align: u ? "center" : "right"}, labels, String(tick.value));
    }
    if (!a.cut && a.breakAt !== undefined && a.breakAt >= scale.min && a.breakAt <= scale.max) {
      const at = scale.position(a.breakAt);
      axisBreak(p, u ? {x: at, y: 0} : {x: 0, y: at}, u, a.breakSize ?? fs * 0.54, sw);
    }
    offsetLabel(p, a.title, t, fs);
    offsetLabel(p, a.unit, unit, fs);
  }
  for (const b of breaks) {
    p.path(b.mask, 0, "white");
    p.path(b.d, b.cut.strokeWidth ?? sw * 0.83);
  }
  offsetLabel(p, m.origin, origin, tickSize);
  offsetLabel(p, m.title, title, fs);
  // Paint larger circles underneath smaller ones. Keep the JSON order and
  // original label owners available for hit testing and double-click editing.
  for (const {item, x, y, r} of [...points].sort((a, b) => b.r - a.r))
    if (r) p.circle(x, y, r, item.strokeWidth ?? circleWidth, item.fill ?? m.fill, item.stroke ?? m.stroke);
  for (const q of points) {
    const label = q.label;
    offsetLabel(p, label?.knockout ? withTextOrigin(label, {...label, knockout: false}) : label, q, fs, 0, q.dy, q.r);
  }
  if (legend) printAreaKey(p, legend, sw, circleWidth, m.fill, m.stroke);
  p.annotate(m.annotations, sw);
  return p.group(m);
}
