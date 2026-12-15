import type {ColumnChartMark as Chart} from "./column-types.js";
import {columnLegend} from "./column-geometry.js";
import {compact} from "./axis-break.js";

type Layout = NonNullable<ReturnType<typeof columnLegend>>;
export function orderColumnKey(l: Layout, from: number, to: number) {
  const order = l.order.slice();
  if (from < 0 || from >= order.length || to < 0 || to >= order.length || from === to) return;
  order.splice(to, 0, ...order.splice(from, 1));
  return order;
}

/** Aim at a swatch or its caption. Distances are measured to whole
 * entries so a long Korean caption doesn't become a dead zone. */
export function keyTarget(l: Layout, x: number, y: number) {
  let nearest = -1,
    score = Infinity;
  for (const [i, e] of l.entries.entries()) {
    const dx = Math.max(0, e.x - x, x - e.anchor.x - e.lw / 2);
    const dy = e.y - y;
    const v = dx * dx + dy * dy;
    if (v < score) {
      score = v;
      nearest = i;
    }
  }
  return nearest;
}

/** Fit as many columns under the chart as printed text permits. */
export function dockColumnKey(m: Chart, side: "bottom" | "right"): Chart {
  const fs = m.fontSize ?? 18;
  const {width, ...style} = m.legend ?? {x: 0, y: 0};
  if (side === "right") return {...m, legend: {...style, x: compact(m.width + fs * 0.85), y: -m.height, columns: 1}};
  let columns = Math.min(64, m.series.length);
  const base = {...style, x: 0, y: fs * 2.15};
  while (columns > 1 && columnLegend({...m, legend: {...base, columns}})!.minimum > m.width) columns--;
  const span = Math.max(columns > 1 ? m.width : 0, columnLegend({...m, legend: {...base, columns}})!.minimum);
  return {...m, legend: {...base, x: compact((m.width - span) / 2), columns, ...(columns > 1 && {width: span})}};
}
