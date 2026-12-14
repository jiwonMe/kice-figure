import {isFree, tidy, unquote, type Declaration} from "../source.js";
import type {Vec} from "../types.js";

export type Points = Record<string, Vec>;
export type Local = "free" | "path" | "turn" | "division" | "dilate" | "offset" | "space";
export const offsets = new Set(["VectorOffset", "DirectionalOffset", "PathTangentOffset", "TangentLine"]);
export const numeric = (v: string | undefined) => v != null && v.trim() !== "" && Number.isFinite(+v);
export const external = (q: Declaration) => unquote(q.fields.kind) === "external";
export const snap = (v: number, by: number) => (by > 0 ? tidy(Math.round(v / by) * by) : tidy(v));
export const unit = (x: number, y: number) => {
  const L = Math.hypot(x, y);
  if (L > 1e-9) return {x: x / L, y: y / L};
};
export const toward = (a?: Vec, b?: Vec) => a && b && unit(b.x - a.x, b.y - a.y);
export const dot = (p: Vec, d: Vec) => p.x * d.x + p.y * d.y;
export const shiftBy = (p: Vec, d: Vec, l = 1) => ({x: p.x + d.x * l, y: p.y + d.y * l});
export function localPoint(q: Declaration): Local | undefined {
  const f = q.fields;
  if (isFree(q)) return "free";
  if (q.kind === "PointOnPath" && numeric(f.t)) return "path";
  if ((q.kind === "RotatePoint" || q.kind === "ArcEnd") && numeric(f.angle)) return "turn";
  if (q.kind === "Division" && +f.m > 0 && +f.n > 0 && (!external(q) || +f.m !== +f.n)) return "division";
  if (q.kind === "DilatePoint" && numeric(f.factor)) return "dilate";
  if (offsets.has(q.kind) && numeric(f.offset)) return "offset";
  if (q.kind === "Point3D" && ["x", "y", "z"].every((k) => numeric(f[k])) && !f.scene) return "space";
}

export function through(pair: string | undefined, pts: Points) {
  const [a, b] = (pair ?? "").split(/\s*->\s*/).map((k) => pts[k]);
  return toward(a, b);
}
export const offsetOrigin = (q: Declaration) => (q.positional[0] ?? "").split(/\s+on\s+/)[0];
export function offsetAxis(q: Declaration, pts: Points) {
  const base = pts[offsetOrigin(q)];
  if (q.kind === "DirectionalOffset") return through(q.positional[1], pts);
  if (q.kind === "VectorOffset" && numeric(q.fields.ux) && numeric(q.fields.uy))
    return unit(+q.fields.ux, -q.fields.uy) ?? {x: 1, y: 0};
  // Use the actual oriented tangent of the resolved path, even for
  // parametric curves and for negative lengths. At zero use the solver.
  const d = toward(base, pts[q.id]);
  const offset = +q.fields.offset;
  if (d && offset) return offset < 0 ? {x: -d.x, y: -d.y} : d;
}

export function pointAxis(q: Declaration, pts: Points) {
  switch (q.kind) {
    case "Projection": {
      const onto = q.positional[0]?.split(/\s+onto\s+/)[1];
      if (/^Axis\(\s*x\s*\)$/.test(onto)) return {x: 1, y: 0};
      if (/^Axis\(\s*y\s*\)$/.test(onto)) return {x: 0, y: 1};
      return through(onto, pts);
    }
    case "Division":
      return toward(pts[q.positional[0]], pts[q.positional[1]]);
    case "DilatePoint": {
      const [from, center] = q.positional[0].split(/\s+about\s+/);
      return toward(pts[center], pts[from]);
    }
  }
  if (offsets.has(q.kind)) return offsetAxis(q, pts);
}

export function centerId(q: Declaration) {
  return q.kind === "ArcEnd" ? q.fields.center : q.positional[0]?.split(/\s+about\s+/)[1];
}
export function divisionAt(q: Declaration, t: number) {
  const a = +q.fields.m,
    b = +q.fields.n;
  // On an extension t=m/(m-n). Never flip through infinity or produce
  // negative ratios when the pointer crosses a segment endpoint.
  const ext = external(q);
  const k = ext ? (a > b ? Math.max(1.001, t) : Math.min(-0.001, t)) : Math.max(0.001, Math.min(0.999, t));
  const sum = a + b;
  const m = tidy((sum * Math.abs(k)) / (Math.abs(k) + Math.abs(1 - k))),
    n = tidy(sum - m);
  if (m > 0 && n > 0 && (!ext || m !== n)) return {m, n};
}
export function distanceAt(q: Declaration, pts: Points, delta: Vec, scale: number, step: number) {
  const d = offsetAxis(q, pts);
  if (d) return {offset: snap(+q.fields.offset + dot(delta, d) / scale, step)};
}

/** Point3D uses ClassGeo's cabinet projection. Move in a plane parallel
 * to the page; the depth axis is an independent, foreshortened handle. */
export function cabinetMove(q: Declaration, delta: Vec, scale: number, step: number, depth: boolean) {
  const f = q.fields;
  if (depth) return {y: snap(+f.y + (Math.SQRT2 * (delta.x - delta.y)) / scale, step)};
  return {x: snap(+f.x + delta.x / scale, step), z: snap(+f.z - delta.y / scale, step)};
}
