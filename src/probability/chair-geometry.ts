import {hull} from "../graphics/hull.js";
import type {Kit, P} from "./types.js";
import {round, type KitLayout, type Cell} from "./layout.js";

/** Project a folding chair in transverse, radial and upright coordinates.
 * Keep manual offsets in page pixels so dragging a chair never changes
 * the camera or its apparent scale. All seats share a vanishing point. */
export function chairGeometry(m: Kit, l: KitLayout, c: Cell) {
  const {theta, width: w, angle} = c;
  const face = theta + (angle * Math.PI) / 180;
  const t = Math.sin(face),
    r = Math.cos(face);
  const squash = m.squash ?? 1;
  const sin = Math.min(0.92, Math.max(0.22, m.squash ?? 0.67)),
    cos = Math.sqrt(1 - sin * sin);
  const orbit = m.layout === "ring" || m.layout === "loose";
  const x0 = orbit ? l.radius * Math.cos(theta) : 0;
  const y0 = orbit ? l.radius * Math.sin(theta) * squash : 0;
  const camera = Math.max(9.7 * m.size, (l.radius * 4 * squash) / sin, 4 * w);
  const magnification = (y: number, z: number) => 1 / (1 - (cos * y + sin * z) / camera);
  const scale = magnification(y0 / sin, 0);
  const at = (u: number, v: number, h = 0): P => {
    const tx = x0 + w * (-u * t + v * r),
      ty = y0 / sin + w * (u * r + v * t),
      height = w * h;
    const k = magnification(ty, height);
    return {
      x: round(c.x - x0 + k * tx),
      y: round(c.y - y0 - 0.54 * w * cos + k * (sin * ty - cos * height)),
    };
  };
  const side = (j: number) => {
    const u = j * 0.576;
    return {
      front: at(j * 0.5, -0.446),
      back: at(j * 0.5, 0.446),
      top: at(j * 0.535, 0.802, 0.975),
      cloth: [at(j * 0.426, 0.446), at(j * 0.426, -0.446)],
      panel: [at(j * 0.426, 0.446), at(j * 0.426, 0.802, 0.975)],
      hem: at(j * 0.426, 0.773, 0.892),
      nearFoot: at(u, -0.489, -0.54),
      farFoot: at(u, 0.837, -0.54),
      pivot: at(u, 0.166, 0.34),
      joint: at(u, 0.55, 0.34),
      arm: [
        at(j * 0.626, -0.186, 0.37),
        at(j * 0.557, -0.186, 0.37),
        at(j * 0.557, 0.59, 0.37),
        at(j * 0.626, 0.59, 0.37),
      ],
    };
  };
  const a = side(-1),
    b = side(1);
  const outline = hull([a, b].flatMap((q) => [q.front, q.back, q.top, q.nearFoot, q.farFoot, ...q.arm]));
  const rear = (b.back.x - a.back.x) * (a.top.y - a.back.y) > (a.top.x - a.back.x) * (b.back.y - a.back.y);
  const up = at(0, 0.802, 0.975),
    seam = at(0, 0.446);
  const skew = Math.atan2(up.x - seam.x, seam.y - up.y);
  const roll = Math.atan2(b.top.y - a.top.y, b.top.x - a.top.x);
  const label = {...at(0, 0.636, 0.479), angle: ((roll * 0.19 + skew * 0.81) * 180) / Math.PI};
  return {a, b, side: r > 0 ? -1 : 1, rear, label, outline, scale, inclination: sin, center: at(0, 0)};
}
export type Chair = ReturnType<typeof chairGeometry>;
