import { t } from "../../i18n/index.js";
import {trackWidth} from "../../graphics/route-stroke.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {MapObject} from "../map-places.js";
import type {MapRoute} from "../world-types.js";
import {inSheet, routePath} from "./path.js";

export type RouteGauge = "routeWidth" | "trackGap";
export function routeGauges(m: MapObject, r: MapRoute, unit: number, g = routePath(m, r)) {
  if (!g) return [];
  const visible = g.rulers.reduce((a, b) => (a.length > b.length ? a : b));
  if (visible.length < 26 * unit) return [];
  // Prefer the midpoint, then check equally distant alternatives near a crop.
  const origin = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.1, 0.9]
    .map((f) => visible.at(f))
    .find((p) => inSheet(m, p));
  if (!origin) return [];
  const angle = (origin.angle * Math.PI) / 180;
  const normal = {x: -Math.sin(angle), y: Math.cos(angle)};
  const width = trackWidth(r);
  const offset = (p: number) => ({x: origin.x + p * normal.x, y: origin.y + p * normal.y});
  const room = (d: number) => {
    const p = offset(d * (unit * 34 + width / 2));
    return Math.min(p.x, m.width - p.x, p.y, m.height - p.y);
  };
  const side = room(1) >= room(-1) ? 1 : -1;
  function grip(part: RouteGauge, sign: number, title: string, value: number, suffix = "") {
    const arm = width / 2 + (part === "trackGap" ? 25 : 27) * unit;
    const dir = {x: normal.x * sign, y: normal.y * sign};
    return {
      part,
      dir,
      origin: origin!,
      at: offset(arm * sign),
      arm,
      angle: origin!.angle + (sign === 1 ? 0 : 180),
      title,
      value: +value.toFixed(2) + suffix,
    };
  }
  const result = [grip("routeWidth", side, r.boundary ? t("경계선 굵기") : t("노선 굵기"), width)];
  if (r.track === "double") result.push(grip("trackGap", -side, t("이중선 안쪽 폭"), 100 * (r.innerRatio ?? 0.56), "%"));
  if (r.track === "rail") result.push(grip("trackGap", -side, t("침목 간격"), r.tieSpacing ?? width * 4.4));
  return result.filter((q) => inSheet(m, q.at));
}
/** Keep drag sensitivity stable when zoom changes. The normal and origin
 * come from the initial path, so dragging past a corner never flips a grip. */
export function gaugePatch(
  r: MapRoute,
  part: RouteGauge,
  dir: Point,
  delta: Point,
  scale: number,
  whole = false,
  precise = false,
) {
  const width = trackWidth(r);
  const d = (delta.x * dir.x + delta.y * dir.y) * scale * (precise ? 0.2 : 1);
  function step(n: number, min: number, max: number, unit: number) {
    return Math.max(min, Math.min(max, +(Math.round(n / unit) * unit).toFixed(3)));
  }
  if (part === "routeWidth") return {strokeWidth: step(width + d * 0.1, 0.1, 120, whole ? 1 : precise ? 0.01 : 0.1)};
  if (r.track === "double")
    return {innerRatio: step((r.innerRatio ?? 0.56) + d * 0.01, 0.05, 0.95, whole ? 0.05 : 0.01)};
  if (r.track === "rail")
    return {tieSpacing: step((r.tieSpacing ?? width * 4.4) + d * 0.25, 0.2, 400, whole ? 1 : 0.1)};
  return {};
}
