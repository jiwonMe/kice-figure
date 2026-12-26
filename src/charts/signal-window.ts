import { t } from "../i18n/index.js";
import type {SignalInset} from "./signal-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {CurveKnot} from "../graphics/cubic.js";

export type WindowBox = Point & {width: number; height: number};
export const middle = (b: WindowBox) => ({x: b.x + b.width / 2, y: b.y + b.height / 2});
export function insideWindow(p: Point, b: WindowBox) {
  return p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
}
function leader(from: WindowBox, to: WindowBox, bend: number) {
  const a = middle(from),
    b = middle(to);
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const gapX = Math.abs(dx) - (from.width + to.width) / 2,
    gapY = Math.abs(dy) - (from.height + to.height) / 2;
  if (Math.max(gapX, gapY) <= 0) return;
  const side = gapX >= gapY;
  const s = side ? Math.sign(dx) : Math.sign(dy);
  if (side) {
    a.x += (s * from.width) / 2;
    b.x -= (s * to.width) / 2;
    b.y -= Math.max(-to.height * 0.2, Math.min(to.height * 0.2, dy * 0.11));
  } else {
    a.y += (s * from.height) / 2;
    b.y -= (s * to.height) / 2;
    b.x -= Math.max(-to.width * 0.2, Math.min(to.width * 0.2, dx * 0.11));
  }
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const normal = {x: -(b.y - a.y) / length, y: (b.x - a.x) / length};
  const mid = {x: (a.x + b.x) / 2 + normal.x * bend, y: (a.y + b.y) / 2 + normal.y * bend};
  const control = {x: mid.x + normal.x * bend, y: mid.y + normal.y * bend};
  return {a, b, normal, mid, control, length};
}

/** The window is always specified on the primary data scales. Per-series
 * scale transforms have already been applied to the drawing coordinates. */
export function signalWindow(v: SignalInset, project: (x: number, y: number) => Point) {
  const {x, y, width, height, xMin, xMax, yMin, yMax} = v;
  if (!(xMax > xMin && yMax > yMin && width > 0 && height > 0))
    throw RangeError(t('확대할 범위의 최댓값과 양의 가로·세로 크기를 확인하세요.'));
  const a = project(xMin, yMin),
    b = project(xMax, yMax);
  const source = {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
  const target = {x, y, width, height};
  const kx = width / source.width,
    ky = height / source.height;
  if (!(kx > 0 && ky > 0 && Number.isFinite(kx + ky))) throw RangeError(t('그래프 확대 배율을 확인하세요.'));
  const local = (p: Point) => ({x: (p.x - source.x) * kx, y: (p.y - source.y) * ky});
  const place = (p: Point) => ({x: x + (p.x - source.x) * kx, y: y + (p.y - source.y) * ky});
  const vector = (p: Point) => ({x: p.x * kx, y: p.y * ky});
  const knot = (k: CurveKnot): CurveKnot => ({...local(k), in: k.in && vector(k.in), out: k.out && vector(k.out)});
  const connector = v.connector === "none" ? undefined : leader(source, target, v.bend ?? 0);
  return {v, source, target, kx, ky, local, place, knot, connector};
}
export type SignalWindow = ReturnType<typeof signalWindow>;
