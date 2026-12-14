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
  function marker(x: number, y: number, style: Style, s: ComboSeries) {
    const {radius: r, stroke, fill} = style;
    if (!r) return;
    const sw = s.kind === "point" ? (s.strokeWidth ?? 0) : Math.min(style.strokeWidth, r * 0.34);
    if (style.marker === "circle") p.circle(x, y, r, sw, fill, stroke);
    else if (style.marker === "square") p.rect(x - r, y - r, 2 * r, 2 * r, sw, fill, stroke);
    else if (style.marker === "triangle")
      p.path("M" + [x, y - r * 1.25] + "l" + [r * 1.12, r * 1.95] + "h" + -2.24 * r + "Z", sw, fill, stroke);
    else p.path("M" + [x, y - r] + "l" + [r, r] + "l" + [-r, r] + "l" + [-r, -r] + "Z", sw, fill, stroke);
  }
  if (m.grid) {
    const axis = axes[m.grid];
    if (!axis) throw Error("격자선이 참조하는 축을 추가하세요.");
    for (const t of axis.ticks)
      if (t.y < -0.001 && t.y > -h + 0.001 && t.major) {
        p.line(0, t.y, w, t.y, m.gridWidth ?? sw * 0.7, "#555555", m.gridDash ?? [4, 3]);
      }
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
    if (m.categoryTicks === "center" || (m.categoryTicks === "between" && q.i + 1 < spots.length)) {
      const x = q.x + (m.categoryTicks === "between" ? l.step / 2 : 0);
      p.line(x, 0, x, -fs * 0.35, sw * 0.83);
    }
    q.lines.forEach((line, j) => p.text(q.x, q.y + j * l.leading, line, {fontSize: l.categorySize}, m.categories, q.i));
  }
  offsetLabel(p, m.title, titles.title, fs);
  offsetLabel(p, m.categoryTitle, titles.categoryTitle, fs);
  for (const {s, samples, style} of traces)
    if (s.kind === "line") {
      const d = comboCurve(samples, s.interpolation);
      if (d) p.path(d, style.strokeWidth, undefined, style.stroke, "round", s.dash);
    }
  if (l.band) {
    p.path(l.band.mask, 0, "white");
    p.path(l.band.d, m.cut?.strokeWidth ?? sw * 0.83);
  }
  for (const {s, samples, style} of traces) {
    let last;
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
        last = q;
      }
    if (last) offsetLabel(p, s.label, last, fs, fs * 1.4, 0);
  }
  const key = l.keys;
  if (key && m.legend) {
    const {x, y, w: kw, h: kh, width, height, size} = key;
    if (m.legend.frame !== false) p.rect(x, y, width, height, m.legend.strokeWidth ?? sw * 0.83, "white");
    for (const {s, x, y, left, style} of key.entries) {
      if (s.kind === "bar") rectangle(x, y - kh / 2, kw, kh, style);
      else {
        if (s.kind === "line") p.line(x, y, x + kw, y, style.strokeWidth, style.stroke, s.dash);
        marker(x + kw / 2, y, style, s);
      }
      p.text(left, y, s.name, {fontSize: size, align: "left"}, s, "name");
    }
  }
  p.annotate(m.annotations);
  return p.group(m);
}
