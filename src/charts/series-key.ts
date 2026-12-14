import {printLabelWidth} from "../print/typography.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import type {DiagramPainter} from "../graphics/diagram.js";

export interface SeriesLegend extends DiagramPoint {
  fontSize?: number;
  frame?: boolean;
  padding?: number;
  gap?: number;
  columns?: number;
  rowHeight?: number;
  swatchWidth?: number;
  swatchHeight?: number;
  width?: number;
  strokeWidth?: number;
}

type Row = {name: string; hideLegend?: boolean};
type Style = {radius: number; marker: string; strokeWidth: number; stroke: string; fill: string};

export function seriesKey<T extends Row, S>(
  m: {series: T[]; legend?: SeriesLegend},
  fs: number,
  sw: number,
  style: (s: T, j: number, fs: number, sw: number) => S,
) {
  const l = m.legend;
  if (!l) return;
  const rows = m.series.map((s, j) => ({s, j})).filter(({s}) => !s.hideLegend);
  if (!rows.length) return;
  let size = l.fontSize ?? fs * 0.88;
  const n = Math.min(rows.length, l.columns ?? 1);
  const w = l.swatchWidth ?? size * 0.95,
    h = l.swatchHeight ?? size * 0.63,
    gap = l.gap ?? size * 0.33;
  const heights = l.rowHeight ?? size * 1.4,
    pad = l.padding ?? size * 0.4;
  const widths = Array<number>(n).fill(0);
  // A single final entry often names a second measure for the whole graph.
  // Let it use the entire last row without pushing the first row's keys apart.
  let lastRow = 0;
  rows.forEach(({s}, k) => {
    const slot = k % n;
    const span = w + gap + printLabelWidth(s.name, size);
    if (n > 1 && k === rows.length - 1 && slot === 0) lastRow = span;
    else widths[slot] = Math.max(widths[slot], span);
  });
  // A renamed series can be longer than the fixed frame. Retain the
  // swatches and compress labels by at most 20%, then widen the frame.
  const fixed = w + gap;
  const overhead = 2 * pad + (n - 1) * gap * 2;
  if (l.width) {
    const text = widths.reduce((a, b) => a + b - fixed, 0);
    const ratio = Math.max(
      0.8,
      Math.min(
        1,
        text > 0 ? (l.width - overhead - fixed * n) / text : 1,
        lastRow > fixed ? (l.width - 2 * pad - fixed) / (lastRow - fixed) : 1,
      ),
    );
    if (ratio < 1) {
      size *= ratio;
      for (let k = 0; k < n; k++) widths[k] = fixed + (widths[k] - fixed) * ratio;
      if (lastRow) lastRow = fixed + (lastRow - fixed) * ratio;
    }
  }
  const min = widths.reduce((a, b) => a + b, 0) + overhead;
  const width = Math.max(l.width ?? 0, min, lastRow + 2 * pad),
    height = heights * Math.ceil(rows.length / n) + pad * 2;
  // Reserve a half-gap of any spare width for print font substitution.
  const space = n === 1 ? 0 : 2 * gap + (width - min) / (n - 0.5);
  const entries = rows.map(({s, j}, k) => {
    const x = l.x + pad + widths.slice(0, k % n).reduce((sum, value) => sum + value + space, 0);
    const y = l.y + pad + heights * (Math.floor(k / n) + 0.5);
    return {x, y, s, j, style: style(s, j, fs, sw), left: x + w + gap};
  });
  return {x: l.x, y: l.y, entries, w, h, width, height, size};
}

export function seriesMarker(p: DiagramPainter, x: number, y: number, style: Style, pointWidth?: number) {
  const {radius: r, stroke, fill} = style;
  if (!r) return;
  const sw = pointWidth ?? Math.min(style.strokeWidth, r * 0.34);
  if (style.marker === "circle") p.circle(x, y, r, sw, fill, stroke);
  else if (style.marker === "square") p.rect(x - r, y - r, 2 * r, 2 * r, sw, fill, stroke);
  else if (style.marker === "triangle")
    p.path("M" + [x, y - r * 1.25] + "l" + [r * 1.12, r * 1.95] + "h" + -2.24 * r + "Z", sw, fill, stroke);
  else p.path("M" + [x, y - r] + "l" + [r, r] + "l" + [-r, r] + "l" + [-r, -r] + "Z", sw, fill, stroke);
}

export function paintSeriesKey<T extends Row, S>(
  p: DiagramPainter,
  key: ReturnType<typeof seriesKey<T, S>>,
  legend: SeriesLegend | undefined,
  sw: number,
  swatch: (s: T, style: S, x: number, y: number, w: number, h: number) => void,
) {
  if (!key || !legend) return;
  const {x, y, w, h, width, height, size} = key;
  if (legend.frame !== false) p.rect(x, y, width, height, legend.strokeWidth ?? sw * 0.83, "white");
  for (const {s, x, y, left, style} of key.entries) {
    swatch(s, style, x, y, w, h);
    p.text(left, y, s.name, {fontSize: size, align: "left"}, s, "name");
  }
}
