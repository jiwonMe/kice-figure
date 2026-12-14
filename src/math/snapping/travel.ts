import {circleEdge, closestPoint, polyline, type Edge} from "../../graphics/snap/edges.js";
import type {Boundary, Travel} from "../../graphics/snap/pick.js";
import {length} from "../coordinates.js";
import type {Declaration, Source} from "../source.js";
import type {Vec} from "../types.js";
import {centerId, external, pointAxis, shiftBy, unit} from "../motion/local.js";
import type {Drive, Motion} from "../motion/inputs.js";
import {pathBoundary, type View} from "./boundaries.js";

export function straightTravel(at: Vec, axis: Vec, span: number, ray = false): Travel {
  return {edges: [{a: ray ? at : shiftBy(at, axis, -span), b: shiftBy(at, axis, span)}]};
}
function onTrack(q: Declaration) {
  if (q.kind === "PointOnPath") return q.positional[0];
  if (q.kind === "ClosestPointOnPath") return q.positional[0]?.split(/\s+on\s+/)[1];
}
const on = (p: Vec, e: Edge) => length(p, closestPoint(e, p)) < 0.001;
const shapeAlong = (targets: Boundary[], p: Vec, test: (e: Edge) => boolean) =>
  targets.find((t) => t.edges.some((e) => on(p, e) && test(e)));

/** Finite supports, analytic motion and the measured trace all refer to
 * the original print frame. Keep an axis restriction for Shift separately. */
export function travelForPoint(
  s: Source,
  v: View,
  z: number,
  targets: Boundary[],
  motion: Motion,
  drive: Drive,
): Travel | undefined {
  const {points: pts} = v.inspection;
  const id = motion.id,
    p = pts[id],
    q = s.byId.get(id)!;
  const span = Math.hypot(v.scene.width, v.scene.height) * 3;
  if (!p || drive.inactive) return;
  const own = drive.inputs[0];
  const rule = !drive.held && own?.owner === id ? own.relation : undefined;
  const axis = drive.axis === undefined && !drive.support ? pointAxis(q, pts) : drive.axis;
  const follow = (path: string) => {
    const target = targets.find((t) => t.id === path);
    if (target?.edges.length) return {edges: target.edges, target};
    const parent = s.byId.get(path),
      guide = v.inspection.guides?.[path];
    if (parent && guide) return {edges: pathBoundary(s, parent, v, guide, z).edges};
  };
  const track = !drive.support && onTrack(q);
  if (track) {
    const rail = follow(track);
    if (rail) return rail;
  }
  if (drive.tracks?.length && drive.axis !== null) {
    for (const key of drive.tracks) {
      const rail = follow(key);
      if (rail?.edges.some((e) => on(p, e))) return rail;
    }
  }
  const center =
    rule && "radius" in rule.track
      ? pts[rule.origin]
      : !drive.support && motion.local === "turn"
        ? pts[centerId(q)]
        : undefined;
  if (center) {
    const r = length(p, center);
    const target = shapeAlong(
      targets,
      p,
      (e) => !!e.arc && length(e.arc.center, center) < 0.002 && Math.abs(r - e.arc.radius) < 0.002,
    );
    return {edges: [circleEdge(center, r)], target: target?.edges.length === 1 ? target : undefined};
  }
  if (rule && "axis" in rule.track) {
    const origin = pts[rule.origin];
    const {axis, ray} = rule.track;
    if (origin) return straightTravel(origin, {x: axis.x, y: -axis.y}, span, ray);
  }
  if (!drive.support && motion.local === "division" && !external(q)) {
    const [a, b] = q.positional.map((k) => pts[k]);
    if (a && b) return {edges: [{a, b}], target: shapeAlong(targets, p, (e) => !e.arc && on(a, e) && on(b, e))};
  }
  if (axis && q.kind === "Projection") {
    const d = pointAxis(q, pts);
    if (d && Math.abs(axis.x * d.y - axis.y * d.x) < 1e-5) {
      const target = shapeAlong(targets, p, (e) => !e.arc && on(shiftBy(p, d, 0.02), e));
      return {...straightTravel(p, d, span), target};
    }
  }
  // For a construction depending on a single changing path, the other
  // path remains the locus (e.g. an intersection on a fixed graph).
  if (drive.axis !== null && ["Intersect", "Tangent", "ConicTangent", "FuncTangent"].includes(q.kind)) {
    if (q.kind === "Intersect") {
      const match = q.positional.map((arg) => arg.match(/^Axis\(\s*([xy])\s*\)$/)).find(Boolean);
      if (match) {
        // Samples on a horizontal or vertical axis may straddle its
        // true ordinate by a few millionths of a pixel after printing.
        const target = targets.find((t) => t.id === "@axis:" + match[1]);
        return {...straightTravel(p, match[1] === "x" ? {x: 1, y: 0} : {x: 0, y: 1}, span), target};
      }
    }
    for (const key of motion.sources) {
      // The analytic intersection belongs to the unchanged parent even
      // when the exported polyline lies just off the true function.
      const target = targets.find(
        (t) => t.id === key && t.edges.length && (q.positional.includes(key) || t.edges.some((e) => on(p, e))),
      );
      if (target) return {target, edges: target.edges};
    }
    // Inline Tangent and Intersect declarations can embed the circle.
    if (q.kind === "Tangent" && axis) {
      const circle = shapeAlong(
        targets,
        p,
        (e) =>
          !!e.arc && Math.abs((p.x - e.arc.center.x) * axis.x + (p.y - e.arc.center.y) * axis.y) < 0.01 * e.arc.radius,
      );
      if (circle) return {target: circle, edges: circle.edges};
    }
  }
  const arms = drive.trajectory ?? drive.locus?.arms;
  if (arms?.length) {
    const edges = arms.flatMap((arm) => polyline(arm.points));
    if (edges.length) return {edges};
  }
  if (axis) return straightTravel(p, axis, span);
  if (!drive.support && own && drive.inputs.length === 1 && q.kind === "FreePoint" && own.owner === id) {
    const d = unit(Number(own.field === "x"), Number(own.field === "y"));
    if (d) return straightTravel(p, d, span);
  }
}
