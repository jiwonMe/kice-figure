import {centerId} from "./local.js";
import {measure} from "./measure.js";
import type {Source} from "../source.js";
import type {Input} from "./inputs.js";
import type {MotionRequest} from "./solve.js";

const tau = Math.PI * 2;
const other = (r: number, a: number, before: number, sign: number) => {
  const rest = r * r - a * a;
  const dir = Math.abs(before) < r * 1e-9 ? sign : Math.sign(before);
  return rest < 1e-12 * r * r ? 0 : dir * Math.sqrt(rest);
};

/** A one-coordinate goal intersects a circle at up to two points. Keep
 * the closer one. At a tie prefer the upper or right-hand intersection.
 * This also covers the seam t=0/1 and antipodal targets, where a purely
 * local derivative points in the wrong direction or vanishes. */
export function circularTarget(s: Source, width: number, request: MotionRequest, input: Input) {
  const {
    ids: [id],
    delta,
    coordinates,
  } = request;
  const relation = input.relation && "radius" in input.relation.track ? input.relation : undefined;
  if (id !== input.owner || (!coordinates && !relation)) return;
  const row = s.byId.get(id)!;
  const angle = input.field === "angle" && (row.kind === "RotatePoint" || row.kind === "ArcEnd");
  if (!angle && !input.circular && !relation) return;
  const center = relation?.origin ?? (angle ? centerId(row) : s.byId.get(row.positional[0])?.fields.center);
  if (!center || !s.byId.has(center)) return;
  const p = measure(s, width, [id, center], [])([]);
  if (!p) return;
  const x = p[0] - p[2],
    y = p[1] - p[3];
  const radius = Math.hypot(x, y);
  if (radius < 1e-8) return;
  let u = x + delta.x,
    v = y + delta.y;
  if (coordinates === "x") v = other(radius, u, y, -1);
  if (coordinates === "y") u = other(radius, v, x, 1);
  if (Math.hypot(u, v) < 1e-8) return input.value;
  const theta = Math.atan2(-v, u);
  if (input.circular) return +((theta / tau + 1) % 1).toPrecision(14);
  const diff = theta - Math.atan2(-y, x);
  const turn = diff - Math.round(diff / tau) * tau;
  return +(input.value + turn * (relation || row.kind === "RotatePoint" ? 360 / tau : 1)).toPrecision(14);
}
