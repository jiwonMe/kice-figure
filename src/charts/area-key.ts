import { t } from "../i18n/index.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {labelBox, offsetLabel, type OffsetLabel} from "../graphics/diagram-label.js";
import type {DiagramPainter} from "../graphics/diagram.js";
import {withTextOrigin} from "../print/text-source.js";
import {printLabelWidth} from "../print/typography.js";

/** The value is proportional to area. The same reference pair is used for
 * every symbol and every key circle, including in geographic displays. */
export type AreaScale = {referenceValue: number; referenceRadius: number};
export interface AreaLegend extends DiagramPoint {
  title?: OffsetLabel;
  values: number[];
  labels?: Record<string, string>;
  width?: number;
  height?: number;
  fontSize?: number;
  lineWidth?: number;
  padding?: number;
  /** Distance from the vertical centre to the start of the value labels. Zero hides the guides. */
  guideLength?: number;
  labelSpacing?: number;
  dash?: number[];
  frame?: boolean;
  /** Offset from the left edge to the common vertical centre line. */
  center?: number;
}
export function areaRadius(s: AreaScale, value: number) {
  const r = s.referenceRadius * Math.sqrt(value / s.referenceValue);
  if (!Number.isFinite(r) || r > 32768 || value < 0 || !(s.referenceValue > 0 && s.referenceRadius > 0))
    throw new RangeError(t('원 크기의 기준값과 반지름을 확인하세요.'));
  return r;
}
export function areaValue(s: AreaScale, radius: number) {
  return s.referenceValue * (Math.max(0, radius) / s.referenceRadius) ** 2;
}
export function areaKey(scale: AreaScale, key: AreaLegend, base: number) {
  const fs = key.fontSize ?? base;
  const padding = key.padding ?? fs * 0.46;
  const circles = key.values
    .map((v, i) => ({value: v, i, r: areaRadius(scale, v), text: key.labels?.[String(v)] ?? String(v)}))
    .sort((a, b) => b.r - a.r);
  const biggest = circles[0].r;
  const span = Math.max(biggest + fs * 0.32, key.guideLength || Math.max(biggest + fs * 0.55, fs * 2));
  const longest = Math.max(...circles.map((c) => printLabelWidth(c.text, fs)));
  const body = biggest + span + longest;
  const titleBox = key.title?.text ? labelBox(key.title, {x: 0, y: 0}, fs) : undefined;
  const titleHeight = titleBox?.height ?? 0;
  // Treat explicit dimensions as a minimum. A longer name or a larger map
  // scale must never push the leftmost ring or the last digit out of its frame.
  const fixed = key.center === undefined ? undefined : Math.max(biggest + padding, key.center);
  const inner = fixed === undefined ? body + 2 * padding : fixed + span + longest + padding;
  const width = Math.max(key.width ?? 0, inner, (titleBox?.width ?? 0) + (key.width ? 0 : 2 * padding));
  const center = key.x + (fixed ?? (width - body) / 2 + biggest);
  const lead = center + span;
  let prev = -Infinity;
  // Close values must remain distinguishable, even when the rings almost touch.
  const rows = circles.map((c) => {
    const top = 2 * (biggest - c.r);
    const y = Math.max(top, prev + (key.labelSpacing ?? fs * 1.07));
    prev = y;
    return {...c, top, y};
  });
  const head = titleHeight + fs * (titleHeight ? (key.height ? 0.27 : 0.7) : 0.5);
  const minHeight = 2 * padding + head + Math.max(2 * biggest, prev + fs * 0.5);
  const height = Math.max(key.height ?? 0, minHeight);
  const bottom = key.y + height - padding - Math.max(0, prev + fs * 0.5 - 2 * biggest);
  const title = {x: key.x + width / 2, y: key.y + padding + titleHeight / 2};
  const items = rows.map((c) => ({
    ...c,
    x: center,
    y: bottom - c.r,
    top: bottom - 2 * c.r,
    ty: bottom - 2 * biggest + c.y,
  }));
  return {key, items, width, height, fs, padding, title, center, lead, bottom};
}
export function printAreaKey(
  p: DiagramPainter,
  l: ReturnType<typeof areaKey>,
  sw: number,
  circleWidth: number,
  fill?: string,
  stroke?: string,
) {
  const {key, items, width, height, fs, title, center, lead} = l;
  const labels = key.labels ?? withTextOrigin(key, {}, "labels");
  if (key.frame !== false) p.rect(key.x, key.y, width, height, key.lineWidth ?? sw, "white");
  offsetLabel(p, key.title, title, fs);
  for (const c of items) if (c.r) p.circle(c.x, c.y, c.r, circleWidth, fill, stroke);
  for (const c of items) {
    const line = key.lineWidth ?? sw * 0.78,
      dash = key.dash ?? [4 * sw, 3 * sw];
    if (line && key.guideLength !== 0 && lead > center + fs * 0.15) {
      const end = lead - fs * 0.15;
      const bend = Math.min(end, center + Math.max(fs * 0.3, c.r));
      if (Math.abs(c.ty - c.top) < 0.01) p.line(center, c.top, end, c.top, line, "black", dash);
      else
        p.path("M" + [center, c.top] + "L" + [bend, c.top] + "L" + [end, c.ty], line, undefined, "black", "butt", dash);
    }
    p.text(lead, c.ty, c.text, {fontSize: fs, align: "left"}, labels, String(c.value));
  }
}
