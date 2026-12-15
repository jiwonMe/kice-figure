import {withTextOrigin} from "../print/text-source.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {printLabelWidth} from "../print/typography.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {columnLayout, columnRect, stackedColumns} from "./column-geometry.js";
import type {ColumnChartMark} from "./column-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";

/** Values, labels and the legend share the same series style and scale. */
export function columnChart(m: ColumnChartMark) {
  const l = columnLayout(m);
  const {fs, sw, p, extent, range, level, base, ticks, groups, bars, legend} = l;
  const ink = new DiagramPainter(sw);
  const line = (a: DiagramPoint, b: DiagramPoint, w = sw) => ink.line(a.x, a.y, b.x, b.y, w);
  const fill = (x: number, y: number, w: number, h: number, s: (typeof bars)[number]["style"]) => {
    if (!(w > 0 && h > 0)) return;
    const d = columnRect(x, y, w, h);
    if (s.pattern) {
      ink.path(d, 0, s.fill);
      inkPattern(ink, d, s.pattern, {x: x + w / 2, y: y + h / 2}, Math.hypot(w, h) / 2);
      if (s.strokeWidth) ink.path(d, s.strokeWidth, undefined, s.stroke);
    } else ink.path(d, s.strokeWidth, s.fill, s.stroke);
  };
  if (m.grid)
    for (const {v} of ticks) {
      if (v > 0 && v < range)
        ink.line(
          p(0, v).x,
          p(0, v).y,
          p(extent, v).x,
          p(extent, v).y,
          m.gridWidth ?? sw * 0.7,
          m.gridStroke ?? "#cdcdcd",
          m.gridDash,
        );
    }
  for (const b of bars) fill(b.x, b.y, b.w, b.h, b.style);
  const boxed = m.frame === "box";
  if (m.frame !== "none") {
    if (boxed) ink.path(columnRect(0, -m.height, m.width, m.height), sw);
    else if (m.frame === "open") {
      line(p(0, 0), p(0, range));
      line(p(extent, 0), p(extent, range));
    } else if (m.arrow !== false) {
      const h = m.headSize ?? fs * 0.6;
      ink.arrow(p(0, 0), p(0, range), sw, h, h * 0.65);
    } else line(p(0, 0), p(0, range));
    if (m.frame !== "value" && (!boxed || (level(base) > 0 && level(base) < range)))
      line(p(0, level(base)), p(extent, level(base)));
  }
  for (const [i, {t, a, b, anchor, dx, dy, length}] of ticks.entries()) {
    if (!m.ticks && t.label) withTextOrigin(m, t.label, "ticks", i, "label");
    if (length) line(a, b, sw * 0.8);
    offsetLabel(ink, t.label, anchor, fs, dx, dy);
  }
  for (const {a, b} of l.separators) line(a, b, sw * 0.8);
  for (const piece of l.breaks) {
    ink.path(piece.mask, 0, "white");
    ink.path(piece.d, m.cut?.strokeWidth ?? sw * 0.83);
  }
  for (const {group, anchor, dx, dy} of groups) offsetLabel(ink, group.label, anchor, fs, dx, dy);
  for (const {cell, label} of bars) {
    if (!label.show) continue;
    const {anchor, offset, size} = label;
    if (cell.label) offsetLabel(ink, cell.label, anchor, size, offset.x, offset.y);
    else {
      const x = anchor.x + offset.x,
        y = anchor.y + offset.y;
      if (m.mode === "percent" && (offset.x || offset.y)) {
        const space = m.horizontal ? size * 0.65 : printLabelWidth(label.value, size) / 2 + 2;
        if (Math.abs(m.horizontal ? offset.y : offset.x) > space)
          ink.line(anchor.x, anchor.y, m.horizontal ? x : x - space, m.horizontal ? y + space : y, sw * 0.75);
      }
      ink.label(cell, "value", () =>
        ink.text(x, y, label.value, {
          fontSize: size,
          haloWidth: m.grid && m.gridDash?.length && !stackedColumns(m) ? Math.max(1, sw * 2) : undefined,
        }),
      );
    }
  }
  for (const key of ["title", "valueTitle", "groupTitle"] as const) {
    const {at, offset} = l[key];
    offsetLabel(ink, m[key], at, fs, offset.x, offset.y);
  }
  if (legend && m.legend) {
    const {x, y, width, height, w, h, entries} = legend;
    if (m.legend.frame !== false) {
      const r = Math.min(m.legend.corner ?? 0, width / 2, height / 2);
      const d = r
        ? "M" +
          [x + r, y] +
          "h" +
          (width - r * 2) +
          "q" +
          [r, 0, r, r] +
          "v" +
          (height - r * 2) +
          "q" +
          [0, r, -r, r] +
          "h" +
          (2 * r - width) +
          "q" +
          [-r, 0, -r, -r] +
          "v" +
          (2 * r - height) +
          "q" +
          [0, -r, r, -r] +
          "Z"
        : columnRect(x, y, width, height);
      ink.path(d, m.legend.strokeWidth ?? sw * 0.82, "white");
    }
    for (const row of entries) {
      fill(row.x, row.y - h / 2, w, h, row.style);
      if (row.s.label) offsetLabel(ink, row.s.label, row.anchor, fs);
      else ink.label(row.s, "id", () => ink.text(row.anchor.x, row.anchor.y, row.label.text, {fontSize: fs}));
    }
  }
  ink.annotate(m.annotations);
  return ink.group(m);
}
