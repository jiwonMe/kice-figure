import { t } from "../../i18n/index.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import type {MapObject} from "../map-places.js";
import type {MapZone} from "../world-types.js";
import {minimumMapPitch} from "../map-patterns.js";
import {inkAngle} from "../../drawing/pattern-motifs.js";
import {zonePath} from "./path.js";
import {zoneIndices, type ZoneSelection} from "./edit.js";

const rad = Math.PI / 180;
export function zoneGauge(m: MapObject, z: MapZone, u: number) {
  if (!z.pattern && !z.feather) return;
  const path = zonePath(m, z);
  if (!path || !path.knots) return;
  const p = path.anchors;
  const x = p.map((p) => p.x),
    y = p.map((p) => p.y);
  const cx = (Math.min(...x) + Math.max(...x)) / 2,
    cy = (Math.min(...y) + Math.max(...y)) / 2;
  if (cx < 0 || cy < 0 || cx > m.width || cy > m.height) return;
  const angle = z.pattern ? inkAngle(z.pattern) : 0;
  const amount = z.pattern?.spacing ?? z.feather!;
  // On a small region the usual 45° dial sits directly on the top-right
  // vertex. Give the whole orbit enough clearance before adding the pitch.
  const radius = Math.max(...p.map((q) => Math.hypot(q.x - cx, q.y - cy))) / u;
  const base = radius < 60 ? Math.max(26, radius + 21) : 26;
  const arm = (base + Math.min(amount, 48) * 1.45) * u;
  const v = {x: Math.cos(angle * rad) * arm, y: -Math.sin(angle * rad) * arm};
  const keep = (x: number, d: number, max: number) =>
    Math.max(11 * u - Math.min(0, d), Math.min(max - 11 * u - Math.max(0, d), x));
  // A narrow zone or the edge of the viewport can still put the dial on a
  // handle. Shift the dial and its pivot together, keeping the angle exact.
  function place(x: number, y: number) {
    const origin = {x: keep(x, v.x, m.width), y: keep(y, v.y, m.height)};
    const at = {x: origin.x + v.x, y: origin.y + v.y};
    if (at.x < 10 * u || at.y < 10 * u || at.x > m.width - 10 * u || at.y > m.height - 10 * u) return;
    if (p.some((q) => Math.hypot(at.x - q.x, at.y - q.y) < 20 * u)) return;
    return {at, origin};
  }
  let spot = place(cx, cy);
  for (const distance of [22, 44, 66]) {
    if (spot) break;
    for (let i = 0; i < 12 && !spot; i++) {
      const a = (angle + i * 30) * rad;
      spot = place(cx + distance * u * Math.cos(a), cy - distance * u * Math.sin(a));
    }
  }
  if (!spot) return;
  const {at, origin} = spot;
  return {
    at,
    origin,
    angle,
    arm,
    amount,
    label: z.pattern ? t("무늬 각도와 간격") : t("영역 번짐"),
    value: z.pattern ? +angle.toFixed(1) + "° · " + +amount.toFixed(2) : +amount.toFixed(2) + " px",
  };
}
export function dragZoneGauge<T extends MapObject>(
  m: T,
  pick: ZoneSelection,
  origin: Point,
  start: Point,
  to: Point,
  scale: number,
  shift = false,
  alt = false,
): T {
  if (!m.zones || (start.x === to.x && start.y === to.y)) return m;
  const relative = (p: Point) => ({
    len: Math.hypot(p.x - origin.x, p.y - origin.y),
    angle: Math.atan2(origin.y - p.y, p.x - origin.x) / rad,
  });
  const a = relative(start),
    b = relative(to);
  const d = (((b.angle - a.angle + 540) % 360) - 180) * (alt ? 0.2 : 1);
  const step = (value: number, by: number) => +(Math.round(value / by) * by).toFixed(2);
  const delta = (((b.len - a.len) * scale) / 1.45) * (alt ? 0.2 : 1);
  const zones = m.zones.slice();
  for (const i of zoneIndices(pick)) {
    const z = m.zones[i];
    if (z.pattern) {
      const angle = step(inkAngle(z.pattern) + d, shift ? 15 : 0.1);
      const min = minimumMapPitch(z.pattern.kind, Math.hypot(m.width, m.height) / 2, z.pattern);
      const spacing = Math.max(
        min,
        Math.min(Math.max(120, z.pattern.spacing), step(z.pattern.spacing + delta, shift ? 1 : 0.05)),
      );
      zones[i] = {
        ...z,
        pattern: {...z.pattern, angle: angle > 360 ? angle - 360 : angle < -360 ? angle + 360 : angle, spacing},
      };
    } else if (z.feather)
      zones[i] = {...z, feather: Math.max(0, Math.min(120, step(z.feather + delta, shift ? 1 : 0.1)))};
  }
  return {...m, zones};
}
