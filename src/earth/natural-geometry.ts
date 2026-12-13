import type {NaturalSymbol, NaturalSymbolsMark} from "./natural-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {seeded} from "../graphics/seeded.js";
import {rad} from "./orbit-geometry.js";
import {polygon, xy} from "../graphics/projected.js";

export const vegetation = (kind: NaturalSymbol["kind"]) =>
  kind === "conifer" || kind === "broadleaf" || kind === "shrub";
export const naturalNames = {
  conifer: "침엽수",
  broadleaf: "활엽수",
  shrub: "관목",
  mountain: "산봉우리",
  grain: "자갈",
  mineral: "광물 결정",
};
export const naturalFill = {
  conifer: "#656565",
  broadleaf: "#c5c5c5",
  shrub: "#999999",
  mountain: "#e2e2e2",
  grain: "#d9d9d9",
  mineral: "#eee",
};
const round = (v: number) => +v.toFixed(4);
export function organicOutline(pts: Point[], tension = 0.17) {
  if (!tension) return polygon(...pts);
  const n = pts.length;
  const control = (i: number, scale: number) => {
    const a = pts[(i + n - 1) % n],
      b = pts[i % n],
      c = pts[(i + 1) % n];
    return xy({x: round(b.x + (c.x - a.x) * scale), y: round(b.y + (c.y - a.y) * scale)});
  };
  let path = "M" + xy(pts[0]);
  for (let i = 0; i < n; i++)
    path += "C" + [control(i, tension), control(i + 1, -tension), xy(pts[(i + 1) % n])].join(" ");
  return path + "Z";
}
export function naturalFrame(q: NaturalSymbol, index = 0) {
  const {width, height, angle = 0, kind, repeat, variation = 0.5} = q;
  const x = q.x + index * (repeat?.dx ?? 0),
    y = q.y + index * (repeat?.dy ?? 0);
  const t = angle * rad,
    c = Math.cos(t),
    s = Math.sin(t);
  const seed = (q.seed ?? 1) + index * 9973;
  const rng = seeded(seed);
  const project = (dx: number, dy: number) => ({x: dx * c - dy * s, y: dx * s + dy * c});
  // Local coordinates span -1..1 on both axes. Repetitions share an
  // orientation and have independent texture, without changing their spacing.
  const at = (u: number, v: number) => ({
    x: round(x + 0.5 * (width * u * c + height * v * s)),
    y: round(y + 0.5 * (height * v * c - width * u * s)),
  });
  const crown = q.crown ?? (kind === "shrub" ? 0.61 : 0.64);
  const tree = vegetation(kind),
    evergreen = kind === "conifer";
  const rock = kind === "grain" || kind === "mineral";
  let path: string,
    outline: [number, number][] = [];
  if (rock) {
    const mineral = kind === "mineral",
      n = mineral ? 7 : 12;
    const phase = rng() * Math.PI * 2;
    outline =
      q.outline ??
      Array.from({length: n}, (_, i) => {
        const a = phase + (2 * Math.PI * (i + variation * (rng() - 0.5) * 0.34)) / n;
        const r = 1 + variation * (rng() - 0.57) * (mineral ? 0.43 : 0.56);
        const shape = (a: number) => (mineral ? Math.sign(a) * Math.sqrt(Math.abs(a)) : a);
        return [round(shape(Math.cos(a)) * r), round(shape(Math.sin(a)) * r)];
      });
    path = organicOutline(
      outline.map(([u, v]) => at(u, v)),
      mineral ? 0 : 0.15,
    );
  } else if (!tree) {
    const peak = variation * (rng() - 0.5) * 0.47;
    path = polygon(
      at(-1, 0.57),
      at(-0.63, -0.02),
      at(-0.4, -0.25),
      at(peak, -1),
      at(0.53, -0.15),
      at(0.76, 0.12),
      at(1, 0.59),
      at(0.93, 0.92),
      at(0.62, 1),
      at(-0.71, 0.75),
    );
  } else {
    const trunk = polygon(at(-0.115, 1), at(-0.057, -0.54), at(0.065, -0.54), at(0.116, 1));
    const top = at(0, -1);
    if (evergreen) {
      const side = (d: number) =>
        Array.from({length: 11}, (_, j) => {
          const f = (j + 1) / 11,
            u = d * (0.15 + 0.85 * Math.pow(f, 0.94)) * (1 + variation * (rng() - 0.5) * 0.21);
          const y = -1 + 2 * crown * (f + variation * (rng() - 0.54) * 0.059);
          return [
            at(u * 0.52, y - crown * 0.24),
            at(u * 0.84, y - crown * 0.175),
            at(u * 0.73, y - crown * 0.15),
            at(u, y),
            at(u * 0.56, y - crown * (0.085 + rng() * 0.04)),
          ];
        }).flat();
      path = polygon(top, ...side(1), at(0, -1 + 2 * crown), ...side(-1).reverse()) + trunk;
    } else {
      const n = 44,
        phase = rng() * 6;
      const points = Array.from({length: n}, (_, j) => {
        const a = (j * Math.PI * 2) / n,
          r = 1 + variation * (0.12 * Math.sin(a * 7 + phase) + 0.095 * Math.cos(a * 11) + 0.25 * (rng() - 0.5));
        return at(Math.cos(a) * r * 0.93, -1 + crown * (1 + Math.sin(a) * r * 0.94));
      });
      path = organicOutline(points) + trunk;
    }
  }
  const radius = Math.max(
    Math.hypot(width, height) * 0.65,
    ...outline.map(([u, v]) => 0.61 * Math.hypot(width * u, height * v)),
  );
  return {q, x, y, index, width, height, angle, at, project, variation, crown, tree, rock, path, seed, outline, radius};
}
export function naturalLayout(m: NaturalSymbolsMark) {
  if (!m.items.length || new Set(m.items.map((s) => s.id)).size !== m.items.length)
    throw Error("Distinct terrain symbol IDs are required");
  const n = m.items.reduce((sum, q) => sum + (q.repeat?.count ?? 1), 0);
  if (n > 2500) throw RangeError("Use up to 2500 terrain symbols per scene");
  const items = m.items.map((q, i) => {
    const copies = Array.from({length: q.repeat?.count ?? 1}, (_, j) => naturalFrame(q, j));
    const first = copies[0],
      last = copies.at(-1)!;
    return {i, q, copies, first, last};
  });
  return {items, fs: m.fontSize ?? 22, sw: m.strokeWidth ?? 1};
}
