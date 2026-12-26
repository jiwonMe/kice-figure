import type {DiagramPoint as Point, DiagramGuide} from "../graphics/diagram-types.js";
import {between, directionOf, offsetPoint} from "../graphics/diagram-vector.js";
import {distance, arcRoute} from "../graphics/routed-path.js";
import {coilPath} from "../physics/mechanics/motion-body.js";
import {rippleGeometry} from "./ripple.js";
import {lengthArc} from "./length-arc.js";
import {xy} from "../graphics/projected.js";

type Guide = DiagramGuide<unknown>;
export const periodicGuide = (g: Guide) => g.kind === "spring" || g.kind === "wave";

export function repeatedStroke(g: Guide, a: Point, b: Point, size: number) {
  const wave = g.kind === "wave",
    length = distance(a, b);
  const coils = g.coils ?? (wave ? 4 : 7);
  if (!Number.isInteger(coils) || coils < 1 || coils > 128) throw RangeError("Invalid repetition count");
  const radius = g.radius ?? size * 0.5,
    lead = Math.min(length * 0.45, g.lead ?? (wave ? 0 : (size * 2) / 3));
  const pad = length ? lead / length : 0;
  const start = between(a, b, pad),
    end = between(a, b, 1 - pad);
  const angle = directionOf(a, b);
  // Keep both shoulders clear as the spring compresses. The projected helix
  // reaches a little past the last winding center.
  const extent = (1 - 2 * pad) / (1 + 1 / coils);
  const path = wave
    ? "M" +
      xy(a) +
      "L" +
      rippleGeometry(start, end, angle, 0, {cycles: coils, amplitude: radius}, g.invert).path.slice(1) +
      "L" +
      xy(b)
    : coilPath(a, b, g.invert ? -radius : radius, coils, pad, extent);
  return {path, start, end, lead, radius, coils, angle, length, wave};
}

/** Print and hit testing share a single path. Trim the shaft below the heads,
 * keeping the arrow tips exactly on the two attachment points. */
export function guideStroke(g: Guide, a: Point, b: Point, size: number) {
  const repeat = periodicGuide(g) ? repeatedStroke(g, a, b, size) : undefined;
  const arc = g.kind === "lengthArc" ? lengthArc(g, a, b, size) : undefined;
  const bend = repeat ? 0 : (arc?.bend ?? g.bend ?? 0);
  const center = between(a, b),
    len = distance(a, b);
  const nx = len ? (a.y - b.y) / len : 0,
    ny = len ? (b.x - a.x) / len : 1;
  const mid = {x: center.x + nx * bend, y: center.y + ny * bend};
  const angle = directionOf(a, b);
  const along = (x: number, y: number) => x * ny - y * nx;
  const across = (x: number, y: number) => x * nx + y * ny;
  const arrow = g.kind === "arrow" || g.kind === "double";
  const route = arc?.route ?? (arrow ? arcRoute(a, b, bend) : undefined);
  const full =
    repeat?.path ??
    (route
      ? route.path(0, route.length)
      : "M" +
        xy(a) +
        (bend ? "Q" + xy({x: center.x + 2 * (nx * bend), y: center.y + 2 * (ny * bend)}) + " " : "L") +
        xy(b));
  const both = g.kind === "double";
  const head = arrow && route ? Math.min(g.headSize ?? size * 0.43, route.length * (both ? 0.46 : 0.92)) : 0;
  const path = route && head ? route.path(both ? head * 0.56 : 0, route.length - head * 0.56) : full;
  const tangent = route && head ? directionOf(a, route.point(Math.min(head, 0.01))) : angle;
  const back = route && head ? directionOf(b, route.point(route.length - Math.min(head, 0.01))) : angle + 180;
  const front = offsetPoint(b, back, head);
  const rear = offsetPoint(a, tangent, head);
  return {repeat, arc, angle, along, across, bend, mid, center, full, path, head, tangent, back, front, rear, len};
}
