import type {MapEnlargement, WorldMapMark} from "./world-types.js";
import type {DetailBox, DetailPoint} from "./world-enlargement.js";

export function cornerOf({width, height, cornerRadius = 0}: DetailBox & {cornerRadius?: number}) {
  return Math.min(width / 2, height / 2, Math.max(cornerRadius, 0));
}
export function insideFrame(q: DetailBox & {cornerRadius?: number}, p: DetailPoint) {
  const r = cornerOf(q);
  const dx = Math.max(0, q.x + r - p.x, p.x - q.x - q.width + r);
  const dy = Math.max(0, q.y + r - p.y, p.y - q.y - q.height + r);
  return dx * dx + dy * dy <= r * r;
}
export function localFrame(q: DetailBox & {cornerRadius?: number}) {
  const r = cornerOf(q),
    w = q.width,
    h = q.height;
  const arc = "A" + r + "," + r + " 0 0 1 ";
  return (
    "M" +
    r +
    ",0H" +
    (w - r) +
    arc +
    w +
    "," +
    r +
    "V" +
    (h - r) +
    arc +
    (w - r) +
    "," +
    h +
    "H" +
    r +
    arc +
    "0," +
    (h - r) +
    "V" +
    r +
    arc +
    r +
    ",0Z"
  );
}
// Reserve a rectangular white knockout around a corner window. Only redraw
// the inner borders where the original neatline has actually been cut.
export function windowMat(m: WorldMapMark, q: MapEnlargement) {
  const gap = q.margin ?? 0;
  if (!gap) return;
  const x = Math.max(0, q.x - gap),
    y = Math.max(0, q.y - gap);
  const right = Math.min(m.width, q.x + q.width + gap),
    bottom = Math.min(m.height, q.y + q.height + gap);
  if (x >= right || y >= bottom) return;
  const b = (m.strokeWidth ?? 0.65) * 0.7;
  const left = x <= 0,
    top = y <= 0,
    east = right >= m.width,
    south = bottom >= m.height;
  const border = [];
  if (m.frame !== false && (left || top || east || south)) {
    if (!left) border.push({x, y, x2: x, y2: bottom});
    if (!top) border.push({x, y, x2: right, y2: y});
    if (!east) border.push({x: right, y, x2: right, y2: bottom});
    if (!south) border.push({x, y: bottom, x2: right, y2: bottom});
  }
  return {
    x: left ? -b : x,
    y: top ? -b : y,
    width: right - x + (Number(left) + Number(east)) * b,
    height: bottom - y + (Number(top) + Number(south)) * b,
    border,
  };
}
export function sourceIndicator(b: DetailBox, q: MapEnlargement) {
  if (!q.sourceDot || q.sourceFrame === false) return b;
  const r = q.sourceDot;
  return {x: b.x + b.width / 2 - r, y: b.y + b.height / 2 - r, width: 2 * r, height: 2 * r, cornerRadius: r};
}

/** External tangents between two rounded rectangles, including a point
 * marker and a pill. Each corner is a circle. A candidate must support
 * every circle, so it can never cross the visible region. */
type Rounded = DetailBox & {cornerRadius?: number};
export function detailLinks(source: Rounded, rect: Rounded) {
  const corners = ({x, y, width: w, height: h}: DetailBox, r: number) => [
    {x: x + r, y: y + r},
    {x: x + w - r, y: y + r},
    {x: x + w - r, y: y + h - r},
    {x: x + r, y: y + h - r},
  ];
  if (
    source.x < rect.x + rect.width + 0.01 &&
    rect.x < source.x + source.width + 0.01 &&
    source.y < rect.y + rect.height + 0.01 &&
    rect.y < source.y + source.height + 0.01
  )
    return [];
  const a = cornerOf(source),
    b = cornerOf(rect),
    from = corners(source, a),
    to = corners(rect, b);
  const links = [];
  for (const sign of [-1, 1]) {
    let best = Infinity,
      line;
    for (const p of from)
      for (const q of to) {
        const dx = q.x - p.x,
          dy = q.y - p.y,
          d = dx * dx + dy * dy;
        if (d <= (a - b) ** 2 || d >= best) continue;
        const t = sign * Math.sqrt(d - (a - b) ** 2);
        const nx = ((a - b) * dx - t * dy) / d,
          ny = ((a - b) * dy + t * dx) / d;
        const valid = (c: DetailPoint, points: DetailPoint[]) =>
          points.every((v) => nx * (v.x - c.x) + ny * (v.y - c.y) <= 1e-7);
        if (!valid(p, from) || !valid(q, to)) continue;
        best = d;
        line = {x: p.x + a * nx, y: p.y + a * ny, x2: q.x + b * nx, y2: q.y + b * ny};
      }
    if (line) links.push(line);
  }
  return links;
}

// Match the control to the diagonal point of a quarter circle. A base
// inset makes a square's rounding handle accessible too.
export const cornerSlope = 1 - Math.SQRT1_2;
export function radiusHandle(q: MapEnlargement, pixel: number) {
  const d = cornerSlope * cornerOf(q) + Math.min(12 * pixel, Math.min(q.width, q.height) * 0.17);
  return {x: q.x + d, y: q.y + d};
}
export function nearestCorner(m: WorldMapMark, q: MapEnlargement) {
  return {
    x: q.x + q.width / 2 < m.width / 2 ? 0 : +(m.width - q.width).toFixed(5),
    y: q.y + q.height / 2 < m.height / 2 ? 0 : +(m.height - q.height).toFixed(5),
  };
}
