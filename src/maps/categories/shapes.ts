type Point = {x: number; y: number};
export type PaintOutline = "rect" | "ellipse" | "polygon";

/** The projected label anchor decides membership, avoiding accidental
 * selection of an entire country by grazing a distant island. */
export function insidePaintOutline(kind: PaintOutline, points: Point[], p: Point) {
  if (points.length < (kind === "polygon" ? 3 : 2)) return false;
  if (kind !== "polygon") {
    const [a, b] = points;
    const w = Math.abs(b.x - a.x),
      h = Math.abs(b.y - a.y);
    if (!w || !h) return false;
    const x = (p.x * 2 - a.x - b.x) / w,
      y = (p.y * 2 - a.y - b.y) / h;
    return kind === "ellipse" ? x * x + y * y <= 1 : Math.max(Math.abs(x), Math.abs(y)) <= 1;
  }
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j];
    const span = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (Math.abs(span) < 1e-7 && (p.x - a.x) * (p.x - b.x) <= 0 && (p.y - a.y) * (p.y - b.y) <= 0) return true;
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y)) inside = !inside;
  }
  return inside;
}
