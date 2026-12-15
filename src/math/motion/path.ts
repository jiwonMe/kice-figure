import svgpath from "svgpath";
import {measuredEllipse} from "../ellipse.js";
import type {coordinates} from "../coordinates.js";
import {tidy, type Declaration} from "../source.js";
import type {MathInspection, Vec} from "../types.js";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
type View = ReturnType<typeof coordinates>;

/** Find a parameter on the closest *drawn* segment. Preserve the branch
 * at a crossing and never connect samples over a gap or move-to. */
function closest(p: Vec, previous: number) {
  let best = Infinity;
  let t: number | undefined;
  function add(x: number, y: number, bx: number, by: number, start: number, end: number) {
    const dx = bx - x,
      dy = by - y;
    const l2 = dx * dx + dy * dy;
    if (!l2) return;
    const u = clamp(((p.x - x) * dx + (p.y - y) * dy) / l2);
    const dist = (p.x - x - u * dx) ** 2 + (p.y - y - u * dy) ** 2;
    const value = start + u * (end - start);
    if (
      dist < best - 1e-7 ||
      (Math.abs(dist - best) <= 1e-7 && t !== undefined && Math.abs(value - previous) < Math.abs(t - previous))
    ) {
      best = dist;
      t = value;
    }
  }
  return {add, value: () => t};
}

export function pointT(q: Declaration, ins: MathInspection, c: View, p: Vec, fallback = 0.5) {
  const {points} = ins;
  const f = q.fields;
  const [a, b] = (q.positional[0] ?? "").split(/\s*->\s*/).map((k) => points[k]);
  if (a && b && ["Line", "Ray", "Segment", "Vector"].includes(q.kind)) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = dx * dx + dy * dy;
    if (d > 0) {
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / d;
      return tidy(q.kind === "Line" ? t : q.kind === "Ray" ? Math.max(0, (t * Math.sqrt(d)) / c.scale) : clamp(t));
    }
  }
  if (q.kind === "Circle" && points[f.center]) {
    const center = points[f.center];
    if (p.x === center.x && p.y === center.y) return fallback;
    return tidy((Math.atan2(center.y - p.y, p.x - center.x) / (2 * Math.PI) + 1) % 1);
  }
  if (q.kind === "Ellipse") {
    const t = measuredEllipse(ins.parameters?.[q.id])?.parameter(p);
    if (t !== undefined) return tidy(t);
  }
  const hit = closest(p, fallback);
  const samples = ins.parameters?.[q.id] ?? [];
  const fixed = +f.xMax > +f.xMin;
  // Symbolic bounds such as xMin=${a} are resolved by ClassGeo. Read
  // the endpoint pixels instead of connecting the 48 coarse t samples.
  const x0 = fixed ? c.canvas({x: +f.xMin, y: 0}).x : samples[0]?.x;
  const x1 = fixed ? c.canvas({x: +f.xMax, y: 0}).x : samples.at(-1)?.x;
  if (["Function", "FunctionGraph"].includes(q.kind) && x0 !== undefined && x1 !== undefined && x1 > x0) {
    // On steep graphs most motion is vertical. Invert the same polyline
    // ClassGeo draws, including a support hidden from the print. End marks
    // (SVG arcs) are decorations, not parts of the function.
    const span = x1 - x0;
    const param = (x: number) => (x - x0) / span;
    const d = ins.paths[q.id] || ins.guides?.[q.id];
    if (d)
      svgpath(d)
        .abs()
        .iterate((s, _, x, y) => {
          if (s[0] === "L" || s[0] === "V" || s[0] === "H") {
            const bx = s[0] === "V" ? x : s[1],
              by = s[0] === "H" ? y : s[0] === "V" ? s[1] : s[2];
            hit.add(x, y, bx, by, param(x), param(bx));
          }
        });
    return tidy(clamp(hit.value() ?? param(p.x)));
  }
  // ClassGeo's own t samples also cover nonuniform parametric curves.
  const n = samples.length - 1;
  for (let i = 1; i <= n; i++) {
    const a = samples[i - 1],
      b = samples[i];
    if (a && b) hit.add(a.x, a.y, b.x, b.y, (i - 1) / n, i / n);
  }
  return tidy(hit.value() ?? fallback);
}
