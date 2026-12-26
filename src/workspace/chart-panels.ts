import {t} from "../i18n/index.js";
import {dockColumnKey} from "../charts/column-key.js";
import type {ColumnChartMark} from "../charts/column-types.js";
import type {Panel, ChartPanels} from "../charts/comparison-sheet.js";
import {comboLayout} from "../charts/combo-geometry.js";
import {columnLayout} from "../charts/column-geometry.js";
import {labelBox, type OffsetLabel} from "../graphics/diagram-label.js";
import {printLabelWidth} from "../print/typography.js";
import {scaleChart} from "./layer-resize.js";

export type SheetBounds = {x: number; y: number; width: number; height: number};
const round = (v: number) => Math.round(v * 1e5) / 1e5;

// Measure the same headings, units, category names and legend used for print.
// Keep plotting areas aligned even if one panel has a wider label.
function spaces(m: Panel) {
  const fs = m.fontSize ?? (m.type === "comboChart" ? 17 : 18);
  let top = -m.height,
    bottom = 0,
    left = 0,
    right = m.width;
  function fit(x: number, y: number, w: number, h: number) {
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + h);
    left = Math.min(left, x);
    right = Math.max(right, x + w);
  }
  function label(s: OffsetLabel | undefined, p: {x: number; y: number}, dx = 0, dy = 0) {
    if (!s?.text) return;
    const a = labelBox(s, p, fs, dx, dy);
    fit(a.x - a.width / 2, a.y - a.height / 2, a.width, a.height);
  }
  if (m.type === "comboChart") {
    const l = comboLayout(m);
    for (const side of ["left", "right"] as const) {
      const axis = m[side],
        scale = l.axes[side];
      if (!axis || !scale || axis.hidden) continue;
      const size = m.tickSize ?? fs;
      const max = Math.max(0, ...scale.ticks.map((t) => printLabelWidth(t.label, size))) + (axis.labelGap ?? fs * 0.18);
      fit(side === "left" ? -max : m.width, -m.height - size / 2, max, m.height + size);
      label(axis.title, l.titles[side]);
    }
    for (const s of l.spots)
      if (l.show[s.i])
        label(
          {text: s.name, fontSize: l.categorySize, leading: l.leading},
          {x: s.x, y: s.y + 0.5 * l.leading * (s.lines.length - 1)},
        );
    for (const h of l.headers) label({text: h.text, fontSize: l.groupSize}, h);
    for (const t of l.traces) if (t.anchor) label(t.s.label, t.anchor, fs * 1.4);
    label(m.title, l.titles.title);
    label(m.categoryTitle, l.titles.categoryTitle);
    if (l.keys) fit(l.keys.x, l.keys.y, l.keys.width, l.keys.height);
  } else {
    const l = columnLayout(m);
    for (const key of ["title", "groupTitle", "valueTitle"] as const)
      label(m[key], l[key].at, l[key].offset.x, l[key].offset.y);
    for (const t of l.ticks) label(t.t.label, t.anchor, t.dx, t.dy);
    for (const g of l.groups) label(g.group.label, g.anchor, g.dx, g.dy);
    for (const b of l.bars) {
      const a = b.label;
      if (a.show) label(b.cell.label ?? {text: a.value, fontSize: a.size}, a.anchor, a.offset.x, a.offset.y);
    }
    if (l.legend) fit(l.legend.x, l.legend.y, l.legend.width, l.legend.height);
  }
  return {left: -left, right, bottom, top: -top};
}

/** Reposition the entire chart only as far as the new legend requires.
 * In a nested group the parent owns placement so only change its legend. */
export function placeColumnKey(m: ColumnChartMark, side: "bottom" | "right", page?: {width: number; height: number}) {
  const next = dockColumnKey(m, side);
  const plot = spaces({...m, legend: undefined});
  const gap = (m.fontSize ?? 18) * 0.55;
  if (side === "bottom") next.legend!.y = round(plot.bottom + gap);
  else next.legend!.x = round(plot.right + gap);
  if (!page) return next;
  const {left, right, top, bottom} = spaces(next);
  const margin = Math.min(gap, page.width * 0.015, page.height * 0.015);
  const k = Math.min(1, (page.width - 2 * margin) / (left + right), (page.height - 2 * margin) / (top + bottom));
  const fit = k === 1 ? next : scaleChart(next, k);
  fit.x = round(Math.max(margin + left * k, Math.min(m.x, page.width - margin - right * k)));
  fit.y = round(Math.max(margin + top * k, Math.min(m.y, page.height - margin - bottom * k)));
  return fit;
}

/** Retain native layers, values and paper coordinates. Fit as one unit when the page is narrower. */
export function arrangePanels(
  panels: Panel[],
  columns: number,
  gap: number,
  center: {x: number; y: number},
  bounds?: SheetBounds,
): ChartPanels {
  const padding = panels.map(spaces);
  columns = Math.min(panels.length, Math.max(1, Math.floor(columns)));
  const rows = Math.ceil(panels.length / columns);
  const edge = (key: keyof ReturnType<typeof spaces>) => Math.max(...padding.map((q) => q[key]));
  const left = edge("left"),
    top = edge("top");
  const dx = left + edge("right") + gap,
    dy = top + edge("bottom") + gap;
  const w = dx * columns - gap,
    h = dy * rows - gap;
  const scale = bounds ? Math.min(1, bounds.width / w, bounds.height / h) : 1;
  let x = center.x - (w * scale) / 2,
    y = center.y - (h * scale) / 2;
  if (bounds) {
    x = Math.max(bounds.x, Math.min(x, bounds.x + bounds.width - w * scale));
    y = Math.max(bounds.y, Math.min(y, bounds.y + bounds.height - h * scale));
  }
  const marks = panels.map((m, i) => {
    const q = scaleChart(m, scale);
    q.x = round((left + (i % columns) * dx) * scale);
    q.y = round((top + Math.floor(i / columns) * dy) * scale);
    return q;
  });
  return {type: "group", name: t("비교 그래프"), encode: {update: {x: {value: round(x)}, y: {value: round(y)}}}, marks};
}

/** Keep the existing group centre fixed even when units extend beyond the left axis. */
export function reflowPanels(group: ChartPanels, columns: number, bounds?: SheetBounds): ChartPanels {
  const {marks} = group;
  const extents = marks.map(spaces);
  const left = Math.max(...extents.map((p) => p.left)),
    right = Math.max(...extents.map((p) => p.right));
  const top = Math.max(...extents.map((p) => p.top)),
    bottom = Math.max(...extents.map((p) => p.bottom));
  const xs = marks.map((q) => q.x),
    ys = marks.map((q) => q.y);
  const x = (group.encode?.update?.x?.value ?? 0) + (Math.min(...xs) - left + Math.max(...xs) + right) / 2;
  const y = (group.encode?.update?.y?.value ?? 0) + (Math.min(...ys) - top + Math.max(...ys) + bottom) / 2;
  const q = arrangePanels(marks, columns, (marks[0].fontSize ?? 17) * 1.15, {x, y}, bounds);
  return {...group, marks: q.marks, encode: q.encode};
}
export function repeatPanel(m: Panel, n: number, bounds?: SheetBounds): ChartPanels {
  const copies = Array.from({length: n}, (_, j) => {
    const symbol = "(" + "가나다라마바사아자차카타파하"[j] + ")";
    const q = structuredClone(m);
    const name = m.title?.text?.replace(/^\([가-힣]\)\s*/, "");
    q.title = {...m.title, text: symbol + (name ? " " + name : "")};
    q.name = q.title.text;
    return q;
  });
  return arrangePanels(
    copies,
    n === 4 ? 2 : n,
    (m.fontSize ?? 17) * 1.15,
    {x: m.x + m.width / 2, y: m.y - m.height / 2},
    bounds,
  );
}
