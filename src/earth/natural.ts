import type {NaturalSymbolsMark} from "./natural-types.js";
import {naturalFill, naturalLayout, naturalFrame, organicOutline} from "./natural-geometry.js";
import {DiagramPainter} from "../graphics/diagram.js";
import {seeded} from "../graphics/seeded.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {polygon, polyline} from "../graphics/projected.js";

type SymbolFrame = ReturnType<typeof naturalFrame>;
function foliage(p: DiagramPainter, f: SymbolFrame) {
  const {q, at, width, height, crown, variation, seed} = f;
  const rnd = seeded(seed + 51),
    pine = q.kind === "conifer",
    small = q.kind === "shrub" || height < 28;
  const w = Math.min(height * 0.03, width * 0.034),
    ink = q.stroke ?? "#505050";
  const trunk = polygon(at(-0.139, 1), at(-0.062, 0.1), at(0.021, -0.77), at(0.064, 0.09), at(0.129, 1));
  p.path(
    trunk,
    w * 0.27,
    {
      gradient: "linear",
      stops: [
        {offset: 0, color: ink},
        {offset: 0.41, color: "#c1c1c1"},
        {offset: 1, color: ink},
      ],
    },
    ink,
  );
  const base = q.fill ?? naturalFill[q.kind];
  const top = -1 + 2 * crown;
  const branch = (d: number, i: number, k: number) => {
    const u = (i + 1) / k;
    const x = d * (pine ? 0.08 + u * 0.8 : Math.max(0.16, Math.sqrt(1 - (2 * u - 1) ** 2)) * 0.8);
    const y = -1 + 2 * crown * (u * 0.85 + 0.074);
    return {x, y};
  };
  const lines = (n: number, color: string, weight: number) => {
    let strokes = "";
    for (let i = 0; i < n; i++)
      for (const d of [-1, 1]) {
        const {x, y} = branch(d, i, n),
          s = variation * (rnd() - 0.5) * 0.12,
          v = pine ? -0.16 : 0.18;
        if (pine) {
          for (let j = 0; j < 5; j++) {
            const u = (j + rnd()) * 0.19;
            const r = variation * (rnd() - 0.5);
            strokes += polyline(
              at(x * u, y + crown * (v * (1 - u) + r * 0.2)),
              at(x * (u + 0.23), y + crown * (v * (1 - u) + 0.054 + r * 0.38)),
            );
          }
          continue;
        }
        strokes += polyline(at(0.01, y + v * crown), at(x * 0.45, y + s + v * crown * 0.6), at(x, y + s));
        const tips = 2;
        for (let j = 1; j <= tips; j++) {
          const a = (j + 0.5) / (tips + 1);
          strokes += polyline(
            at(x * a, y + s + v * crown * (1 - a)),
            at(x * (a + 0.14), y + crown * ((rnd() - 0.5) * 0.12 + -0.1)),
          );
        }
      }
    p.path(strokes, weight, undefined, color, "round");
  };
  if (pine) {
    p.path(f.path.split("Z")[0] + "Z", 0, base);
    lines(small ? 5 : 13, "#bbbbbb", w * 0.54);
    lines(small ? 4 : 10, ink, w * 0.43);
  } else {
    p.path(f.path.split("Z")[0] + "Z", small ? w * 0.76 : 0, base, ink);
    const patches = small ? 16 : 38;
    const paths = ["", "", "", ""];
    for (let i = 0; i < patches; i++) {
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt((i + 0.3) / patches) * 0.87;
      const u = Math.cos(a) * r,
        v = Math.sin(a) * r;
      const size = 0.24 + rnd() * (small ? 0.16 : 0.09);
      const pt = Array.from({length: 9}, (_, j) => {
        const th = (j * Math.PI * 2) / 9,
          dist = size * (1 + variation * (rnd() - 0.52) * 0.65);
        return at(u * 0.91 + Math.cos(th) * dist, top - crown + crown * (v * 0.88 + Math.sin(th) * dist * 0.76));
      });
      const slot = Math.min(3, Math.max(0, Math.floor((u * 0.13 - v * 0.76 + rnd() + 0.54) * 1.96)));
      paths[slot] += organicOutline(pt, 0.115);
    }
    const palette = small ? ["#6b6b6b", base, "#b6b6b6", "#dadada"] : ["#a4a4a4", base, "#d1d1d1", "#e3e3e3"];
    for (const [i, path] of paths.entries()) if (path) p.path(path, 0, palette[i]);
    lines(small ? 3 : 7, ink, w * 0.48);
    p.path(polyline(at(-0.03, 0.67), at(0.02, top - 0.27), at(0, -0.76)), w * 0.72, undefined, ink);
    lines(small ? 3 : 7, "#e3e3e3", w * 0.32);
  }
}
function symbol(p: DiagramPainter, f: SymbolFrame) {
  const {q, tree, at, rock, width, path} = f;
  if (tree) {
    foliage(p, f);
    return;
  }
  const stroke = q.stroke ?? (rock ? "black" : "#626262"),
    w = q.strokeWidth ?? (rock ? p.strokeWidth : width * 0.026);
  const fill = q.fill ?? naturalFill[q.kind];
  p.path(path, rock ? w : 0, fill, stroke);
  if (q.pattern) inkPattern(p, path, q.pattern, f, f.radius);
  if (!rock) {
    const peak = at(f.variation * (seeded(f.seed)() - 0.5) * 0.47, -1);
    p.path(polygon(peak, at(-0.5, 0.23), at(-0.37, 0.06), at(-0.09, 0.39)), 0, "#b2b2b2");
    p.path(
      polyline(at(-1, 0.57), at(-0.63, -0.02), at(-0.4, -0.25), peak, at(0.53, -0.15), at(0.76, 0.12), at(1, 0.59)),
      w,
      undefined,
      stroke,
    );
    for (const d of [-1, 1])
      p.path(polyline(at(d * 0.6, 0.26), at(d * 0.27, -0.29), peak, at(d * 0.076, 0.32)), w, undefined, stroke);
  } else if (q.kind === "mineral" && q.cleavage !== false) {
    const random = seeded(f.seed + 33);
    for (let j = -1; j < 2; j++) {
      const y = 0.27 * j;
      p.path(polyline(at(-0.73 + 0.37 * random(), y), at(0.31 + 0.41 * random(), y)), w * 0.66, undefined, stroke);
    }
  }
}
export function naturalSymbols(m: NaturalSymbolsMark) {
  const {items, fs, sw} = naturalLayout(m),
    p = new DiagramPainter(sw);
  for (const {copies} of items) for (const f of copies) symbol(p, f);
  for (const {q, first} of items) offsetLabel(p, q.label, first, fs, 0, q.height * 0.5 + fs * 0.75);
  p.annotate(m.annotations);
  return p.group(m);
}
