import type {BenchAnchor, BenchKind, BenchPart, OpticalBenchMark, ThinLens} from "./bench-types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";

const sizes: Record<BenchKind, [number, number]> = {
  object: [0.23, 1.5],
  image: [0.23, -1.5],
  lens: [0.65, 5.8],
  point: [0.35, 0],
  lamp: [0.8, 3.7],
  screen: [1.6, 4.8],
  target: [1.45, 4.35],
  eye: [1.28, 1],
  magnifier: [2.4, 1],
  slit: [0.28, 5.6],
  illumination: [1.7, 1.45],
  laser: [2.4, 1.3],
  sensor: [1.5, 0.4],
};

export function partBox(part: BenchPart, fs: number, rail = false) {
  const {at: x, kind} = part,
    y = part.offset ?? 0;
  const arrow = kind === "image" || kind === "object";
  const width = part.width ?? (rail && kind === "slit" ? fs : !rail && kind === "screen" ? 2 : sizes[kind][0] * fs);
  const height =
    part.height ?? (rail && kind === "lens" ? fs * 2.45 : rail && kind === "slit" ? fs * 2.2 : sizes[kind][1] * fs);
  if (!arrow && height === 0 && kind !== "point" && kind !== "illumination")
    throw new RangeError("Expected a positive bench height");
  if (!arrow && height < 0) throw new RangeError("Bench heights are signed only for arrows");
  const tip = {x, y: arrow ? y - height : y - height / 2},
    base = {x, y};
  const top = arrow ? Math.min(tip.y, y) : tip.y,
    bottom = arrow ? Math.max(tip.y, y) : y + height / 2;
  const center = {x, y: (top + bottom) / 2};
  const headWidth = Math.max(width, part.headWidth ?? width * 2.12);
  const headLength = Math.min(Math.abs(height), part.headLength ?? fs * 0.42);
  const span = arrow ? headWidth : width;
  const separation = part.separation ?? 0;
  const aperture = Math.min(part.aperture ?? fs * 0.18, Math.max(0, height - separation), separation || height);
  if (kind === "slit" && (separation >= height || aperture <= 0 || aperture < (part.aperture ?? 0) - 1e-6))
    throw new RangeError("The openings must fit inside the slit plate");
  const openings = separation ? [y - separation / 2, y + separation / 2] : [y];
  const segments =
    kind !== "slit"
      ? []
      : [top, ...openings.map((v) => v + aperture / 2)].map((start, i) => ({
          start,
          end: i < openings.length ? openings[i] - aperture / 2 : bottom,
        }));
  return {
    part,
    x,
    y,
    width,
    height,
    arrow,
    top,
    bottom,
    center,
    tip,
    base,
    headLength,
    headWidth,
    span,
    separation,
    aperture,
    openings,
    segments,
  };
}
export type BenchBox = ReturnType<typeof partBox>;

export function stripPosition(b: BenchBox) {
  return {x: b.x + b.width / 2 + (b.part.patternGap ?? 5), y: b.y - (b.part.pattern?.height ?? 0) / 2};
}

export function benchShape(b: BenchBox) {
  const {part, x, y, width: w, top, bottom, tip, headLength, headWidth} = b;
  if (b.arrow) {
    const end = tip.y + Math.sign(b.height) * headLength,
      half = w / 2;
    return (
      "M" +
      [x - half, y] +
      "V" +
      end +
      "H" +
      (x - headWidth / 2) +
      "L" +
      [x, tip.y] +
      "L" +
      [x + headWidth / 2, end] +
      "H" +
      (x + half) +
      "V" +
      y +
      "Z"
    );
  }
  if (part.profile === "concave") {
    const l = x - w / 2,
      r = x + w / 2;
    return (
      "M" + [l, top] + "H" + r + "Q" + [x - w * 0.12, y, r, bottom] + "H" + l + "Q" + [x + w * 0.12, y, l, top] + "Z"
    );
  }
  return "M" + [x, top] + "Q" + [x + w, y, x, bottom] + "Q" + [x - w, y, x, top] + "Z";
}

/** The principal rays include the parallel incident ray and the ray through
 * the optical centre. Their intersection can be real, virtual or at infinity. */
export function thinLens(c: ThinLens, lens: BenchBox, object: BenchBox, length: number, fs: number) {
  if (lens.part.kind !== "lens" || object.part.kind !== "object")
    throw new TypeError("A construction needs a lens and an object arrow");
  const u = Math.abs(object.x - lens.x);
  const sign = object.x > lens.x ? -1 : 1;
  const f = lens.part.profile === "concave" ? -c.focalLength : c.focalLength;
  const left = {x: lens.x - c.focalLength, y: lens.y},
    right = {x: lens.x + c.focalLength, y: lens.y};
  if (u < 1e-6) return {left, right, status: "coincident" as const, lines: []};
  const h = lens.y - object.tip.y,
    from = object.tip,
    center = lens.base;
  const hit = {x: lens.x, y: from.y};
  const run = sign > 0 ? length - lens.x : lens.x;
  const end = (slope: number, y: number) => ({x: lens.x + run * sign, y: y + run * slope});
  const lines: {a: DiagramPoint; b: DiagramPoint; extension?: boolean}[] = [
    {a: from, b: hit},
    {a: hit, b: end(h / f, hit.y)},
    {a: from, b: center},
    {a: center, b: end(h / u, lens.y)},
  ];
  if (Math.abs(u - f) < 1e-6) return {left, right, status: "infinity" as const, lines};
  const v = (f * u) / (u - f),
    magnification = -v / u,
    x = lens.x + sign * v;
  const image = partBox(
    {
      kind: "image",
      id: "image",
      at: x,
      height: h * magnification,
      offset: lens.y,
      width: object.width,
      ...(v < 0 && {dash: [4, 3]}),
      label: c.imageLabel,
    },
    fs,
  );
  const visible = x >= 0 && x <= length;
  if (v < 0) {
    const distance = Math.max(-Math.max(0, sign > 0 ? lens.x : length - lens.x), v);
    for (const [start, k] of [
      [hit, h / f],
      [center, h / u],
    ] as const)
      lines.push({a: start, b: {x: lens.x + sign * distance, y: start.y + distance * k}, extension: true});
  }
  return {
    left,
    right,
    lines,
    v,
    magnification,
    image,
    visible,
    status: v < 0 ? ("virtual" as const) : ("real" as const),
  };
}

export function benchLayout(m: OpticalBenchMark) {
  const fs = m.fontSize ?? 26;
  const parts = m.parts.map((p) => partBox(p, fs, !!m.rail));
  const map = new Map(parts.map((b) => [b.part.id, b]));
  if (map.size !== parts.length) throw new TypeError("Duplicate optical bench part");
  function get(id: string) {
    const item = map.get(id);
    if (!item) throw new TypeError("Unknown optical bench part: " + id);
    return item;
  }
  function anchor(a: BenchAnchor): DiagramPoint {
    if (typeof a === "number") return {x: a, y: 0};
    if (typeof a === "string") return get(a).base;
    if ("part" in a) {
      const item = get(a.part);
      const y =
        a.end === "upperSlit"
          ? item.openings[0]
          : a.end === "lowerSlit"
            ? item.openings.at(-1)!
            : a.end === "tip"
              ? item.tip.y
              : a.end === "top"
                ? item.top
                : a.end === "bottom"
                  ? item.bottom
                  : item.y;
      return {x: item.x + (a.dx ?? 0), y: y + (a.dy ?? 0)};
    }
    return a;
  }
  const guides = (m.guides ?? []).map((guide) => ({guide, a: anchor(guide.from), b: anchor(guide.to)}));
  const c = m.construction;
  const construction = c && thinLens(c, get(c.lens), get(c.object), m.length, fs);
  if (m.rail && m.length / (m.rail.spacing ?? fs * 0.35) > 5000) throw new RangeError("Too many rail ticks");
  return {parts, get, fs, guides, anchor, construction};
}
