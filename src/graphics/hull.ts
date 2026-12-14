import type {DiagramPoint as Point} from "./diagram-types.js";

const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** Monotone chain in screen coordinates. */
export function hull(points: Point[]) {
  const sorted = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  function side(points: Point[]) {
    const result: Point[] = [];
    for (const q of points) {
      while (result.length > 1 && cross(result[result.length - 2], result[result.length - 1], q) <= 0) result.pop();
      result.push(q);
    }
    result.pop();
    return result;
  }
  return [...side(sorted), ...side(sorted.reverse())];
}

export function insideHull(points: Point[], p: Point) {
  return points.length >= 3 && points.every((a, i) => cross(a, points[(i + 1) % points.length], p) >= 0);
}
