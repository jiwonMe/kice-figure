import type {DiagramPoint as Point, DiagramBox} from "./diagram-types.js";
import {between} from "./diagram-vector.js";

const xy = ({x, y}: Point) => x + "," + y;

/** Path and grips share the same tangent points. The tail attaches to the
 * side crossed by the ray from the centre, without touching either corner. */
export function calloutGeometry({x, y}: Point, box: DiagramBox, forcedSide?: number) {
  const {width: w, height: h, tail} = box;
  const rx = w / 2,
    ry = h / 2,
    r = Math.min(rx, ry, box.corner ?? 0);
  const dx = tail?.x ?? 0,
    dy = tail?.y ?? 0,
    tip = {x: x + dx, y: y + dy};
  const side = forcedSide ?? (Math.abs(dx) * ry > Math.abs(dy) * rx ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  const vertical = side === 1 || side === 3;
  const half = vertical ? ry : rx,
    along = vertical ? dy : dx;
  const width = Math.max(0, Math.min(tail?.width ?? h * 0.2, 2 * (half - r)));
  const limit = half - r - width / 2;
  const at = tail?.at ?? 0.5,
    shift = (at * 2 - 1) * limit;
  const attach = (u: number) =>
    vertical ? {x: x + (side === 1 ? rx : -rx), y: y + u} : {x: x + u, y: y + (side === 2 ? ry : -ry)};
  const base = attach(shift),
    left = attach(shift - width / 2),
    right = attach(shift + width / 2);
  const active = !!tail && width > 0 && (Math.abs(dx) > rx || Math.abs(dy) > ry);
  const bend = tail?.bend ?? (shift - along) * 0.32;
  const joint = (p: Point) => {
    const q = between(p, tip);
    return {x: q.x + (vertical ? 0 : bend), y: q.y + (vertical ? bend : 0)};
  };
  const corners = [
    {x: x - rx, y: y - ry},
    {x: x + rx, y: y - ry},
    {x: x + rx, y: y + ry},
    {x: x - rx, y: y + ry},
  ];
  let d = "";
  for (const [i, q] of corners.entries()) {
    const a = corners[(i + 1) % 4],
      b = corners[(i + 2) % 4];
    const len = i % 2 ? h : w,
      other = i % 2 ? w : h;
    if (!i) d = "M" + xy(between(q, a, r / len));
    if (active && side === i) {
      const [p, t] = i < 2 ? [left, right] : [right, left];
      d += "L" + xy(p) + "Q" + xy(joint(p)) + " " + xy(tip) + "Q" + xy(joint(t)) + " " + xy(t);
    }
    d += "L" + xy(between(q, a, 1 - r / len));
    if (r) d += "Q" + xy(a) + " " + xy(between(a, b, r / other));
  }
  return {d: d + "Z", active, tip, base, vertical, side, left, right, limit, at, width, corner: r, bend};
}
