import type {FieldLine, FieldLinesMark, FluxAnchor} from "./flux-types.js";

export const fluxPatterns = {
  opposite: "서로 다른 극",
  like: "같은 극",
  round: "둥근 극",
  charges: "두 점전하",
} as const;
export type FluxPattern = keyof typeof fluxPatterns;

/** Sparse families of cubic curves. The opposite side is derived at layout time. */
export function makeFieldLines(pattern: FluxPattern, x: number, y: number, scale = 1): FieldLinesMark {
  const lines: FieldLine[] = [];
  const p = (x: number, y: number) => ({x: x * scale, y: y * scale});
  const first = (at: number): FluxAnchor => ({pole: "first", at});
  const second = (at: number): FluxAnchor => ({pole: "second", at});
  const top = (at: number): FluxAnchor => ({edge: "top", at});
  const left = (at: number): FluxAnchor => ({edge: "left", at});
  function add(
    from: FluxAnchor,
    to: FluxAnchor,
    a: number,
    b: number,
    c: number,
    d: number,
    at = 0.5,
    mirror?: FieldLine["mirror"],
    reverseAcross = false,
  ) {
    lines.push({
      id: "L" + (lines.length + 1),
      from,
      to,
      out: p(a, b),
      in: p(c, d),
      at,
      ...(mirror && {mirror}),
      ...(reverseAcross && {reverseAcross}),
    });
  }
  const common = {
    type: "fieldLines" as const,
    x,
    y,
    lines,
    fontSize: 26.5 * scale,
    strokeWidth: 1.08 * scale,
    poleStrokeWidth: 1.19 * scale,
    headSize: 11.4 * scale,
  };
  if (pattern === "charges") {
    for (const [a, b, c, d] of [
      [34, -17, -57, -12],
      [22, -39.5, -56, -28.6],
      [11, -78.5, -52, -37],
      [-30, -103, -60, -77],
      [-94.4, -112.2, -69.2, -145.9],
      [-218, -101, -82, -266],
    ])
      add(first(0), second(0), a, b, c, d, 0.5, "axis");
    for (const [t, a, b, c, d] of [
      [0.239, 6.9, -38.3, 22.6, 35.7],
      [0.568, 12.7, -43.4, -0.6, 67.2],
      [0.904, 22.9, -33.8, -13.7, 37.8],
    ])
      add(second(0), top(t), a, b, c, d, 0.5, "axis");
    for (const t of [-0.639, -0.365, -0.153])
      lines.push({id: "L" + (lines.length + 1), from: second(0), to: {edge: "right", at: t}, mirror: "axis"});
    const charge = (text: string) => ({label: {text, dy: -25 * scale, haloWidth: 3.6 * scale}, fill: "#e6e6e6"});
    return {
      ...common,
      shape: "point",
      length: 345 * scale,
      span: 295 * scale,
      gap: 142.77 * scale,
      poleWidth: 16.1 * scale,
      first: charge("A"),
      second: charge("B"),
      arrows: false,
      frame: false,
    };
  }
  if (pattern === "round") {
    add(second(0), first(0), -29, 0, 29, 0, 0.62);
    add(second(0.54), first(0.17), -16, 6, 36, 9, 0.76, "axis");
    add({edge: "right", at: 0.94}, first(0.32), -17, -20, 58, 24, 0.835, "axis");
    add({edge: "bottom", at: -0.215}, first(0.52), 1, -25, 13, 10, 0.66, "axis");
    add(left(0.92), first(0.73), 24, -1, 16, 16, 0.69, "axis");
    add(left(0.56), first(0.94), 11, -1, 3, 7, 0.44, "axis");
    return {
      ...common,
      shape: "round",
      length: 158.6 * scale,
      span: 161.44 * scale,
      gap: 81.4 * scale,
      poleWidth: 49.44 * scale,
      angle: -90,
      first: {label: {text: "B", dy: -0.4 * scale}},
      second: {label: {text: "C", dy: 2 * scale}},
    };
  }
  const side = (x: number): FluxAnchor => ({pole: "first", side: "top", at: (68 - x) / 34});
  if (pattern === "opposite") {
    for (const [t, h, c] of [
      [1, 40, 17],
      [0.5, 26, 18],
      [0.25, 14.2, 19],
      [0.088, 4.95, 20],
    ])
      add(first(-t), second(-t), c, -h, -c, -h, 0.5, "axis");
    add(side(47.5), top(-0.48), 1, -12, 1, 9, 0.59, "both", true);
    add(side(61), left(-0.965), -8, -19, 20, 0, 0.39, "both", true);
    add(side(82), left(-0.59), -6, -4, 7, 0, 0.54, "both", true);
  } else {
    add(first(-0.53), top(-0.227), 11, -15, 0, 17, 0.45, "both");
    add(first(-0.26), top(-0.105), 22, -9, 0, 27, 0.44, "both");
    add(first(-0.088), top(-0.02), 35, -4, -2, 55, 0.285, "both");
    add(side(38), top(-0.406), 0, -11, 3, 10, 0.59, "both");
    add(side(51), top(-0.65), -3.5, -14, 7, 9, 0.62, "both");
    add(side(63), left(-0.86), -10, -15, 14, 0.6, 0.53, "both");
    add(side(87), left(-0.555), -5, -2, 5, 0, 0.53, "both");
  }
  return {
    ...common,
    shape: "bar",
    length: 203.84 * scale,
    span: 135.94 * scale,
    gap: 67.96 * scale,
    poleWidth: 67.92 * scale,
    first: {label: {text: "a", dx: 13 * scale}},
    second: {label: {text: "b", dx: -13 * scale}},
  };
}
