import { t as tr } from "../../i18n/index.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {Solid, SectionKind} from "./types.js";
import {sectionExpression} from "./expression.js";

export const rad = (d: number) => (d * Math.PI) / 180;
export const mix = (a: number, b: number, t: number) => a * (1 - t) + b * t;
export const along = (p: Point, d: Point, t: number) => ({x: p.x + d.x * t, y: p.y + d.y * t});
export const step = (scale: number, deg: number) => ({x: scale * Math.cos(rad(deg)), y: scale * Math.sin(rad(deg))});
export function sample<T>(a: number, b: number, n: number, fn: (x: number) => T) {
  return Array.from({length: n + 1}, (_, i) => fn(mix(a, b, i / n)));
}

export const sectionHeight = (kind: SectionKind) =>
  kind === "semicircle" ? 0.5 : kind === "equilateral" ? Math.sqrt(3) / 2 : 1;
export function sectionArea(side: number, kind: SectionKind) {
  return side ** 2 * (kind === "semicircle" ? Math.PI / 8 : kind === "equilateral" ? Math.sqrt(3) / 4 : 1);
}

/** A single oblique projection is used for the floor curve, the body and the
 * moving cut. Angles are in screen coordinates, z grows upwards. */
export function sectionGeometry(m: Solid) {
  const {start: a, end: b, xScale, yScale, zScale, xAngle, yAngle, section} = m;
  if (!(a < b)) throw Error(tr('구간 시작값을 끝값보다 작게 입력하세요.'));
  if (!(xScale > 0 && yScale > 0 && zScale > 0 && xAngle + yAngle >= 5))
    throw Error(tr('투영축이 겹치지 않게 각도를 조절하세요.'));
  const X = step(xScale, xAngle),
    Y = step(yScale, -yAngle);
  const project = (x: number, y = 0, z = 0): Point => ({x: X.x * x + Y.x * y, y: X.y * x + Y.y * y - z * zScale});
  const f = sectionExpression(m.expression);
  function base(x: number) {
    const v = f.value(x, m.k ?? 1);
    const value = v < 0 && v >= -1e-9 ? 0 : v;
    if (!(value >= 0 && Number.isFinite(value)) || Math.abs(value) * Math.max(yScale, zScale) > 1e6)
      throw Error(
        tr('x = {0}에서 유한하고 0 이상인 밑변 길이가 필요합니다. 함수식과 구간을 확인하세요.', Number(x.toPrecision(6))),
      );
    return value;
  }
  function at(x: number) {
    const side = base(x);
    const front = project(x),
      back = project(x, side);
    const height = side * sectionHeight(section);
    const peak = project(x, side / 2, height);
    const top = project(x, 0, height),
      far = project(x, side, height);
    // P(0) is the front foot, P(pi) the rear. The projected diameter remains
    // aligned with Y even when X and Y have different foreshortening.
    const arc = (t: number) => project(x, (side * (1 - Math.cos(t))) / 2, (side * Math.sin(t)) / 2);
    const outline =
      section === "square"
        ? [front, top, far, back]
        : section === "equilateral"
          ? [front, peak, back]
          : sample(0, Math.PI, 64, arc);
    return {x, side, height, peak, front, back, top, far, arc, outline};
  }
  const start = at(a),
    end = at(b),
    slice = at(mix(a, b, m.slice ?? 0.5));
  const curveMin = Math.min(a, m.curveMin ?? a),
    curveMax = Math.max(b, m.curveMax ?? b);
  const xMin = m.xMin ?? Math.min(0, curveMin) - 0.2,
    xMax = m.xMax ?? Math.max(0, curveMax) + 0.42;
  const yMin = m.yMin ?? -0.25,
    yMax = m.yMax ?? Math.max(1, start.side, end.side, slice.side) + 0.4;
  if (xMin >= xMax || yMin >= yMax) throw Error(tr('좌표축의 최솟값은 최댓값보다 작아야 합니다.'));
  const limit = (x: number) => project(x, base(x));
  const axisX = [project(xMin), project(xMax)],
    axisY = [project(0, yMin), project(0, yMax)];
  const guide = (left: boolean) => {
    const q = left ? start : end;
    const before = (left ? m.startBefore : m.endBefore) ?? 0.4;
    const after = (left ? m.startAfter : m.endAfter) ?? 0.65;
    return [project(q.x, -before), project(q.x, q.side + after)];
  };
  return {
    X,
    Y,
    a,
    b,
    start,
    end,
    slice,
    axisX,
    axisY,
    xMin,
    xMax,
    yMin,
    yMax,
    curveMin,
    curveMax,
    guide,
    project,
    at,
    base,
    limit,
    tex: f.tex,
  };
}
export type Geometry = ReturnType<typeof sectionGeometry>;
export type Cut = Geometry["start"];
