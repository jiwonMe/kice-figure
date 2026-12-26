import { t as tr } from "../i18n/index.js";
import {paintSeriesKey, seriesMarker} from "./series-key.js";
import {withTextOrigin} from "../print/text-source.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import type {ComboChartMark as Chart, ComboSeries} from "./combo-types.js";
import {columnRect} from "./column-geometry.js";
import {comboLayout, comboCurve, type comboStyle} from "./combo-geometry.js";

export function comboChart(m: Chart) {
  const l = comboLayout(m),
    {width: w, height: h, axes, fs, sw, bar, traces, spots, titles} = l;
  const p = new DiagramPainter(sw);
  const tickSize = m.tickSize ?? fs;
  type Style = ReturnType<typeof comboStyle>;
  function rectangle(x: number, y: number, width: number, height: number, style: Style) {
    if (height <= 0) return;
    const d = columnRect(x, y, width, height);
    p.path(d, style.pattern ? 0 : style.strokeWidth, style.fill, style.stroke);
    if (style.pattern) {
      inkPattern(p, d, style.pattern, {x: x + width / 2, y: y + height / 2}, Math.hypot(width, height) / 2);
      if (style.strokeWidth) p.path(d, style.strokeWidth, undefined, style.stroke);
    }
  }
  const marker = (x: number, y: number, style: Style, s: ComboSeries) =>
    seriesMarker(p, x, y, style, s.kind === "point" ? (s.strokeWidth ?? 0) : undefined);
  if (l.zeroY !== undefined) p.line(0, l.zeroY, w, l.zeroY, sw * 0.92, undefined, m.zeroDash);
  if (m.grid) {
    const axis = axes[m.grid];
    if (!axis) throw Error(tr('격자선이 참조하는 축을 추가하세요.'));
    let position = 0;
    for (const t of axis.ticks)
      if (
        (m.gridMinor || t.major) &&
        position++ % (m.gridEvery ?? 1) === 0 &&
        t.y < -0.001 &&
        t.y > -h + 0.001 &&
        (l.zeroY === undefined || Math.abs(t.y - l.zeroY) > 0.001)
      ) {
        p.line(0, t.y, w, t.y, m.gridWidth ?? sw * 0.7, "#555555", m.gridDash ?? [4, 3]);
      }
  }
  const horizontal = m.categoryAxis,
    groups = horizontal?.groups;
  for (const x of l.grid)
    p.line(
      x,
      0,
      x,
      -h,
      horizontal?.gridWidth ?? m.gridWidth ?? sw * 0.7,
      "#555555",
      horizontal?.gridDash ?? m.gridDash ?? [4, 3],
    );
  if (groups)
    for (const q of l.headers) {
      if (q.i && groups.divider !== false) p.line(q.left, 0, q.left, -h, sw * 0.92);
      if (q.text) p.text(q.x, q.y, q.text, {fontSize: l.groupSize}, groups.labels, q.i);
    }
  for (const {s, samples, style} of traces)
    if (s.kind === "bar")
      for (const q of samples)
        if (q) rectangle(q.x - bar / 2, Math.min(q.y, q.base), bar, Math.abs(q.y - q.base), style);
  if (m.frame === "box" || m.frame === undefined) p.rect(0, -h, w, h);
  else {
    p.line(0, 0, w, 0);
    p.line(0, 0, 0, -h);
    if (m.frame === "open" || (m.right && !m.right.hidden)) p.line(w, 0, w, -h);
  }
  for (const side of ["left", "right"] as const) {
    const axis = m[side],
      scale = axes[side];
    if (!scale || !axis || axis.hidden) continue;
    const x = side === "left" ? 0 : w,
      sign = side === "left" ? -1 : 1;
    const labels = axis.labels ?? withTextOrigin(axis, {}, "labels");
    const len = axis.tickLength ?? fs * 0.34;
    for (const t of scale.ticks) {
      if (len && Math.abs(t.y) > 0.001 && (t.y > -h + 0.001 || m.frame === "open" || m.frame === "axes"))
        p.line(x, t.y, x - sign * len, t.y, sw * 0.7);
      if (t.label)
        p.text(
          x + sign * (axis.labelGap ?? fs * 0.18),
          t.y - (t.value === scale.min ? (axis.minLabelInset ?? 0) : 0),
          t.label,
          {
            fontSize: tickSize,
            align: side === "left" ? "right" : "left",
          },
          labels,
          String(t.value),
        );
    }
    offsetLabel(p, axis.title, titles[side], fs);
  }
  for (const q of spots) {
    if (
      (m.categoryTicks === "center" && l.show[q.i]) ||
      (m.categoryTicks === "between" && q.i + 1 < spots.length && (q.i + 1) % (horizontal?.every ?? 1) === 0)
    ) {
      const x = m.categoryTicks === "between" ? l.between(q.i) : q.x;
      const y = l.categoryBase;
      const d = y === 0 ? 0 : fs * 0.175;
      p.line(x, y + d, x, y + d - fs * 0.35, sw * 0.83);
    }
    if (!l.show[q.i]) continue;
    q.lines.forEach((line, j) =>
      p.text(q.labelX, q.y + j * l.leading, line, {fontSize: l.categorySize, haloWidth: q.haloWidth}, m.categories, q.i),
    );
  }
  offsetLabel(p, m.title, titles.title, fs);
  offsetLabel(p, m.categoryTitle, titles.categoryTitle, fs);
  for (const {s, samples, style} of traces)
    if (s.kind === "line") {
      const d = comboCurve(samples, s.interpolation);
      if (d) p.path(d, style.strokeWidth, undefined, style.stroke, s.dash?.length ? "butt" : "round", s.dash);
    }
  if (l.band) {
    p.path(l.band.mask, 0, "white");
    p.path(l.band.d, m.cut?.strokeWidth ?? sw * 0.83);
  }
  for (const {s, samples, style, anchor} of traces) {
    for (const q of samples)
      if (q) {
        if (s.kind !== "bar") marker(q.x, q.y, style, s);
        if (s.showValues) {
          const stacked = m.stacked && s.kind === "bar";
          let offset = stacked ? (q.base - q.y) / 2 : (q.end < q.start ? 1 : -1) * (fs * 0.63 + style.radius);
          if (stacked && l.band && (q.base - l.band.y) * (q.y - l.band.y) < 0) {
            const far = Math.abs(q.y - l.band.y) > Math.abs(q.base - l.band.y) ? q.y : q.base;
            offset = (far + l.band.y) / 2 - q.y;
          }
          p.text(
            q.x,
            q.y + offset,
            String(q.value),
            {fontSize: fs * 0.82, haloWidth: Math.max(1, sw * 2)},
            s.values,
            q.i,
          );
        }
      }
    if (anchor) offsetLabel(p, s.label, anchor, fs, fs * 1.4, 0, s.labelAt === undefined ? undefined : 0);
  }
  paintSeriesKey(p, l.keys, m.legend, sw, (s, style, x, y, w, h) => {
    if (s.kind === "bar") rectangle(x, y - h / 2, w, h, style);
    else {
      if (s.kind === "line") p.line(x, y, x + w, y, style.strokeWidth, style.stroke, s.dash);
      marker(x + w / 2, y, style, s);
    }
  });
  p.annotate(m.annotations);
  return p.group(m);
}
