import type {FieldLinesMark, FieldLine, FluxAnchor, PoleName} from "./flux-types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {rad} from "../../earth/orbit-geometry.js";
import {delta} from "../../graphics/geometry-clip.js";
import {directedCurve} from "../../drawing/directed-curve.js";
import {ellipse, polygon, xy} from "../../graphics/projected.js";

export const poleNames = ["first", "second"] as const;
export const otherPole = (key: PoleName) => (key === "first" ? "second" : "first");
export const poleSign = (key: PoleName) => (key === "first" ? -1 : 1);
export function reflections(line: FieldLine) {
  const result = [{sx: 1, sy: 1}];
  if (line.mirror === "axis" || line.mirror === "both") result.push({sx: 1, sy: -1});
  if (line.mirror === "across" || line.mirror === "both") result.push({sx: -1, sy: 1});
  if (line.mirror === "both") result.push({sx: -1, sy: -1});
  return result;
}

export const minLength = (m: FieldLinesMark) => m.gap + (m.shape === "bar" ? 0 : m.poleWidth);

export function fluxLayout(m: FieldLinesMark) {
  const {angle = 0, length, span, poleWidth, gap, shape, fontSize: fs = 26} = m;
  if (length < minLength(m) || gap >= length || span < poleWidth || (shape === "point" && gap < poleWidth))
    throw new RangeError("The field frame must contain two separate poles.");
  if (new Set(m.lines.map((l) => l.id)).size !== m.lines.length) throw Error("Duplicate field-line ID");
  const a = length / 2,
    b = span / 2,
    r = poleWidth / 2,
    g = gap / 2,
    cos = Math.cos(angle * rad),
    sin = Math.sin(angle * rad);
  const point = (x: number, y: number) => ({x: x * cos + y * sin, y: y * cos - x * sin});
  const invert = ({x, y}: Point) => ({x: x * cos - y * sin, y: y * cos + x * sin});
  const project = ({x, y}: Point) => point(x, y);
  const frame = [point(-a, -b), point(a, -b), point(a, b), point(-a, b)];
  const tipCenter = g + (shape === "round" ? r : 0);
  function raw(q: FluxAnchor): Point {
    if ("x" in q) return q;
    const t = q.at ?? 0;
    if ("edge" in q) {
      if (q.edge === "left" || q.edge === "right") return {x: q.edge === "left" ? -a : a, y: b * t};
      return {x: a * t, y: q.edge === "top" ? -b : b};
    }
    const s = poleSign(q.pole);
    if (shape === "point") return {x: s * g, y: 0};
    if (q.side && q.side !== "front")
      return {x: s * (a + ((tipCenter - a) * (1 + t)) / 2), y: q.side === "top" ? -r : r};
    if (shape === "bar") return {x: s * g, y: r * t};
    return {x: s * (tipCenter - r * Math.cos((t * Math.PI) / 2)), y: r * Math.sin((t * Math.PI) / 2)};
  }
  function slide(q: FluxAnchor, pos: Point): FluxAnchor {
    if ("x" in q) return pos;
    const clamp = (v: number) => Math.max(-1, Math.min(1, +v.toFixed(5)));
    if ("edge" in q) return {...q, at: clamp(q.edge === "left" || q.edge === "right" ? pos.y / b : pos.x / a)};
    if (shape === "point") return q;
    const sign = poleSign(q.pole);
    if (q.side && q.side !== "front")
      return {...q, at: clamp((2 * (a - sign * pos.x)) / Math.max(0.001, a - tipCenter) - 1)};
    if (shape === "round") return {...q, at: clamp((2 / Math.PI) * Math.atan2(pos.y, tipCenter - sign * pos.x))};
    return {...q, at: clamp(pos.y / r)};
  }
  const poles = poleNames.map((key) => {
    const sign = poleSign(key),
      pole = m[key];
    const center = point(sign * (shape === "point" ? g : (a + g) / 2), 0);
    const face = point(sign * g, 0),
      edge = point(sign * tipCenter, -r);
    const l = point(sign * a, -r),
      end = point(sign * tipCenter, r),
      last = point(sign * a, r);
    const d =
      shape === "point"
        ? ellipse(center, r, r)
        : shape === "bar"
          ? polygon(l, edge, end, last)
          : "M" + xy(l) + "L" + xy(edge) + "A" + [r, r, 0, 0, +(sign < 0)] + "," + xy(end) + "L" + xy(last) + "Z";
    return {key, sign, center, face, edge, d, pole};
  });
  const families = m.lines.map((line) =>
    reflections(line).map(({sx, sy}) => {
      const display = (q: Point) => point(q.x * sx, q.y * sy);
      const unmirror = (v: Point) => {
        const q = invert(v);
        return {x: q.x * sx, y: q.y * sy};
      };
      const p = display(raw(line.from)),
        q = display(raw(line.to));
      const reverse = !!line.reverse !== (sx < 0 && !!line.reverseAcross);
      const curve = directedCurve(
        {
          id: line.id,
          from: "",
          to: "",
          out: line.out && display(line.out),
          in: line.in && display(line.in),
          arrow: line.arrow ?? m.arrows ?? true,
          headSize: line.headSize ?? m.headSize ?? fs * 0.435,
          at: line.at,
          strokeWidth: line.strokeWidth,
        },
        p,
        q,
        fs,
      );
      const handle = (side: "from" | "to") => (side === "from" ? delta(curve.segment.c, p) : delta(curve.segment.d, q));
      return {...curve, sx, sy, reverse, handle, line, unmirror};
    }),
  );
  return {frame, point, invert, project, raw, slide, poles, families, angle, fs, a, b, r, g};
}
export type FluxLayout = ReturnType<typeof fluxLayout>;
