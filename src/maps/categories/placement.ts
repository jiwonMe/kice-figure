import {categoryFont, categoryKey} from "./key.js";
import {legendBox, scaleBox, occupiedLabelBox, overlap, type MapItem, type MapBox} from "../map-labels.js";
import {pinLegendLayout} from "../pin-legend.js";
import type {MapObject} from "../map-places.js";
import type {MapCategories, CategoryLegend} from "./model.js";

/** Only the explicit placement command searches for room. Text edits and
 * brush strokes preserve the legend origin instead of shifting the map. */
export function placeCategoryKey(
  m: MapObject,
  set: MapCategories,
  items: MapItem[],
  coverage?: (area: MapBox) => number,
): CategoryLegend {
  const base = set.legend ?? {x: 0, y: 0, frame: true};
  const map = {...m, categories: {...set, legend: {...base, includeEmpty: true}}};
  const gap = categoryFont(map) * 0.54;
  const fixed = [
    legendBox(m),
    scaleBox(m),
    pinLegendLayout(m),
    ...(m.type === "koreaMap"
      ? [
          ...(m.insets ?? []),
          m.districtView,
          ...(m.lenses ?? []).map((q) => ({
            x: q.x - q.radius,
            y: q.y - q.radius,
            width: q.radius * 2,
            height: q.radius * 2,
          })),
        ]
      : (m.enlargements ?? [])),
  ].filter((q): q is MapBox => !!q);
  const labels = items.filter((q) => q.row.label || q.row.card || q.pin).map(occupiedLabelBox);
  let chosen = base,
    best = Infinity;
  for (const horizontal of [base.horizontal ?? false, !base.horizontal]) {
    map.categories.legend = {...map.categories.legend, horizontal};
    const box = categoryKey(map)?.box;
    if (!box) continue;
    const {width: w, height: h} = box;
    const right = Math.max(gap, m.width - w - gap),
      bottom = Math.max(gap, m.height - h - gap);
    const room = Math.max(0, w + gap * 2 - m.width) + Math.max(0, h + gap * 2 - m.height);
    for (const [x, y] of [
      [gap, bottom],
      [right, bottom],
      [gap, gap],
      [right, gap],
      [(gap + right) / 2, bottom],
      [(gap + right) / 2, gap],
      [gap, (gap + bottom) / 2],
      [right, (gap + bottom) / 2],
      ...[0.25, 0.75].flatMap((t) => [
        [gap + (right - gap) * t, gap],
        [gap + (right - gap) * t, bottom],
        [gap, gap + (bottom - gap) * t],
        [right, gap + (bottom - gap) * t],
      ]),
    ]) {
      const pad = {x: x - gap * 0.5, y: y - gap * 0.5, width: w + gap, height: h + gap};
      const f = (b: MapBox) => Math.min(1, overlap(b, pad) / Math.max(1, b.width * b.height));
      const count = items.filter(
        (q) => q.x >= pad.x && q.x <= pad.x + pad.width && q.y >= pad.y && q.y <= pad.y + pad.height,
      ).length;
      const score =
        room * 500 +
        (coverage?.(pad) ?? 0) * 60 +
        Math.min(20, count) +
        fixed.reduce((v, b) => v + f(b) * 100, 0) +
        labels.reduce((v, b) => v + f(b) * 40, 0);
      if (score < best) {
        best = score;
        chosen = {...base, x: +x.toFixed(3), y: +y.toFixed(3), horizontal};
      }
    }
  }
  return chosen;
}
