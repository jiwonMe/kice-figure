import type {DiagramPainter} from "../graphics/diagram.js";
import {inkPattern} from "../graphics/diagram-pattern.js";
import {projectedArc, ellipsePath} from "../graphics/projected.js";
import {point, polygon, xy} from "./sediment-block-geometry.js";
import {dishFissures, type SurfaceLayout} from "./sediment-surface-geometry.js";
import type {SedimentSurfaceMark as Surface} from "./sediment-surface-types.js";

export function paintDish(p: DiagramPainter, m: Surface, g: SurfaceLayout) {
  const {w, cx, cy, depth, radius, ry, base, surface, size, sw} = g;
  const line = m.stroke ?? "#191919";
  const fill = m.fill ?? "#e3e3e3";
  const ellipse = (rx: number, h: number, y: number) => (u: number, v: number) => point(cx + rx * u, y + h * v);
  const band = (rx: number, r: number, top: number, bottom: number) => {
    const a = ellipse(rx, r, top),
      b = ellipse(rx, r, bottom);
    return projectedArc(a, 0, 180) + "L" + xy(b(-1, 0)) + projectedArc(b, 180, -180, true) + "Z";
  };
  const rim = Math.min(sw * 4, w * 0.025),
    lift = Math.min(cy * 0.46, rim);
  const cap = ellipsePath(ellipse(radius, ry, surface));
  const outer = ellipsePath(ellipse(cx, cy, cy));
  const wall = band(cx, cy, cy, cy + depth);
  p.path(outer, 0, "white");
  if (depth > sw) p.path(wall, sw, "white", line);
  p.path(ellipsePath(ellipse(cx - rim, cy - lift, cy)), sw * 0.66, undefined, line);
  if (surface < base) {
    const material = band(radius, ry, surface, base);
    p.path(material, sw, fill, line);
    inkPattern(
      p,
      material,
      {kind: "grain", size: sw * 1.1, spacing: Math.max(w / 25, sw * 4), color: "#747474", seed: g.seed},
      point(cx, (base + surface) / 2 + ry * 0.6),
      radius + base - surface,
    );
  }
  const network = dishFissures(g, m.sites);
  p.path(cap, sw, fill, line);
  inkPattern(
    p,
    cap,
    {kind: "grain", size: sw * 0.68, spacing: Math.max(w / 12, sw * 6), seed: g.seed, color: "#878787"},
    point(cx, surface),
    radius,
  );
  if (network.d) p.path(network.d, size, undefined, line, "round");
  if (surface < base)
    for (const {x, y} of network.mouths) {
      const half = Math.min(size * 2.1, radius - Math.abs(x - cx));
      if (half <= 0) continue;
      const v = Math.min(base - surface, (base - surface) * (0.4 + 0.45 * g.relief));
      const path = polygon([point(x - half, y - 0.16 * size), point(x + half, y - 0.16 * size), point(x, v + y)]);
      p.path(path, sw * 0.58, "#626262", line);
    }
  p.path(outer, sw, undefined, line);
  if (depth > sw) p.path(projectedArc(ellipse(cx - rim, cy - lift, cy), 0, 180), sw * 0.72, undefined, line);
}
