import {categoryKey} from "./categories/key.js";
import {koreaLayout, type KoreaMapMark} from "./korea-map.js";
import {legendBox, scaleBox, type MapBox} from "./map-labels.js";

// Find the largest translation and uniform scale that respect the printed
// fixtures. Horizontal bands follow the source geography (not rendered pixels)
// so a legend can tuck into the empty space above a coast. Only an explicit
// Fit or a new scope changes the view. Style edits must not make a map jump.
export function composeKorea(m: KoreaMapMark): KoreaMapMark {
  const sheet = {...m, view: undefined};
  const {width, height} = m;
  const layout = koreaLayout(sheet);
  const bounds = [
    ...(m.insets ?? []),
    ...(m.lenses ?? []).map((q) => ({x: q.x - q.radius, y: q.y - q.radius, width: 2 * q.radius, height: 2 * q.radius})),
    m.districtView,
    categoryKey(m)?.box,
    legendBox(m),
    scaleBox(sheet),
  ].filter((q): q is MapBox => !!q);
  const margin = 0.025 * Math.min(width, height);
  const gap = Math.max(margin * 0.75, m.strokeWidth ?? 0.7);
  const samples = 72;
  const bands = Array.from({length: samples}, (_, i) => ({
    x0: Infinity,
    x1: -Infinity,
    y0: (height * i) / samples,
    y1: (height * (i + 1)) / samples,
  }));
  let top = Infinity,
    bottom = -Infinity,
    left = Infinity,
    right = -Infinity;
  layout.footprint((x, y) => {
    const line = bands[Math.max(0, Math.min(samples - 1, Math.floor((y / height) * samples)))];
    line.x0 = Math.min(line.x0, x);
    line.x1 = Math.max(line.x1, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    left = Math.min(left, x);
    right = Math.max(right, x);
  });
  if (!Number.isFinite(left + right + top + bottom)) return sheet;
  const rows = bands.filter((b) => b.x1 >= b.x0);
  for (let i = 0; i <= 68; i++) {
    const k = 0.95 - i * 0.01;
    let best = Infinity,
      dx = 0,
      dy = 0;
    const x = ((1 - k) * width) / 2,
      y = ((1 - k) * height) / 2;
    const yMin = margin - top * k,
      yMax = height - margin - bottom * k;
    if (yMin > yMax + 0.0001) continue;
    for (let j = 0; j <= 28; j++) {
      const ty = yMin + ((yMax - yMin) * j) / 28;
      let lo = margin - left * k,
        hi = width - margin - right * k;
      for (const q of bounds) {
        const east = q.x + q.width / 2 > width / 2;
        for (const b of rows) {
          if (b.y1 * k + ty < q.y - gap || b.y0 * k + ty > q.y + q.height + gap) continue;
          if (east) hi = Math.min(hi, q.x - gap - b.x1 * k);
          else lo = Math.max(lo, q.x + q.width + gap - b.x0 * k);
        }
        if (hi < lo - 0.0001) break;
      }
      if (hi < lo - 0.0001) continue;
      const tx = Math.max(lo, Math.min(x, hi));
      const score = (tx - x) ** 2 + (ty - y) ** 2;
      if (score < best) {
        dx = tx;
        dy = ty;
        best = score;
      }
    }
    if (!Number.isFinite(best)) continue;
    const [east, north] = layout.transform.invert([(width / 2 - dx) / k, (height / 2 - dy) / k])!;
    return {...m, view: {east, north, km: layout.view.km / k}};
  }
  return sheet;
}

// Preserve a manually panned, rotated or zoomed map when the author imports
// data or toggles a scale. Compare the previous full-precision geographic view.
export function recomposeKorea(previous: KoreaMapMark, next: KoreaMapMark) {
  const view = previous.view;
  if (view) {
    const fitted = composeKorea(previous).view;
    if (!fitted || view.rotation || fitted.east !== view.east || fitted.north !== view.north || fitted.km !== view.km)
      return next;
  }
  return composeKorea(next);
}
