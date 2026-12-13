import type {PeriodChartMark, PeriodStyle} from "./period-types.js";
import {periodLayout} from "./period-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {labelBox, offsetLabel} from "../graphics/diagram-label.js";
import {polyline} from "../graphics/projected.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

export function periodChart(m: PeriodChartMark) {
  const {rows, ticks, key, fs, sw, vertical, point, title, titleOffset} = periodLayout(m);
  const p = new DiagramPainter(sw),
    notes: (() => void)[] = [];
  function area(r: {d: string; radius: number; center: DiagramPoint}, s: PeriodStyle) {
    if (s.fill) p.path(r.d, 0, s.fill);
    if (s.pattern) inkPattern(p, r.d, s.pattern, r.center, r.radius);
  }
  // Paint backgrounds before ruling any shared edges.
  for (const {row, title, periods} of rows) {
    if (title) area(title, {fill: row.titleFill});
    if (!row.dimensions) for (const {p, rect} of periods) area(rect, p);
  }
  const rules = new Set<string>();
  function rule(a: DiagramPoint, b: DiagramPoint) {
    const path = polyline(a, b);
    if (!rules.has(path)) p.path(path, sw);
    rules.add(path);
  }
  for (const {row, periods, title, near, far, head} of rows) {
    if (title) {
      p.path(title.d, sw);
      notes.push(() => offsetLabel(p, row.title, title.center, fs));
    }
    if (!row.dimensions) {
      rule(point(0, near), point(m.length, near));
      rule(point(0, far), point(m.length, far));
    }
    rule(point(0, near), point(0, far));
    for (const {a, b, anchor, label} of periods) {
      rule(point(b, near), point(b, far));
      if (row.dimensions) {
        const center = vertical ? anchor.x : anchor.y;
        const bounds = label && labelBox(label, anchor, fs);
        const half = bounds ? (vertical ? bounds.height : bounds.width) / 2 + fs * 0.11 : 0;
        const mid = (a + b) / 2 + (vertical ? (bounds?.dy ?? 0) : (bounds?.dx ?? 0));
        if (mid - half > a)
          p.arrow(point(Math.min(b, mid - half), center), point(a, center), sw * 0.78, head, head * 0.62);
        if (mid + half < b)
          p.arrow(point(Math.max(a, mid + half), center), point(b, center), sw * 0.78, head, head * 0.62);
      }
      notes.push(() => offsetLabel(p, label, anchor, fs));
    }
  }
  for (const {t, start, tip, offset} of ticks) {
    p.path(polyline(start, tip), sw);
    notes.push(() => offsetLabel(p, t.label, tip, fs, offset.x, offset.y));
  }
  if (key) {
    area(key.rect, key);
    p.path(key.rect.d, sw);
    notes.push(() => offsetLabel(p, key.label, key, fs, key.width / 2 + fs * 1.14));
  }
  offsetLabel(p, m.title, title, fs, titleOffset.x, titleOffset.y);
  for (const draw of notes) draw();
  p.annotate(m.annotations);
  return p.group(m);
}
