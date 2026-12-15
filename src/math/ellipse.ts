import type {Vec} from "./types.js";
import {length} from "./coordinates.js";

/** Recover the two axes in ClassGeo's own parameter order, including the
 * direction of increasing t in screen coordinates. No formula evaluation. */
export function measuredEllipse(samples: Vec[] | undefined) {
  if (!samples) return;
  const n = samples.length - 1;
  if (n < 8 || n % 4) return;
  const a = samples[0],
    b = samples[n / 4],
    c = samples[n / 2],
    d = samples[(n * 3) / 4];
  if (!a || !b || !c || !d || !samples[n] || length(a, samples[n]) > 0.001) return;
  const center = {x: (a.x + c.x) / 2, y: (a.y + c.y) / 2};
  const u = {x: a.x - center.x, y: a.y - center.y};
  const v = {x: b.x - center.x, y: b.y - center.y};
  const rx = Math.hypot(u.x, u.y),
    ry = Math.hypot(v.x, v.y);
  if (
    !(rx > 0.001 && ry > 0.001) ||
    Math.abs(u.x * v.x + u.y * v.y) > 1e-6 * rx * ry ||
    Math.hypot(b.x + d.x - 2 * center.x, b.y + d.y - 2 * center.y) > 0.001
  )
    return;
  const angle = (Math.atan2(u.y, u.x) * 180) / Math.PI;
  const arc = `A${rx} ${ry} ${angle} 0 ${u.x * v.y > u.y * v.x ? 1 : 0} `;
  return {
    path: `M${a.x} ${a.y}${arc}${c.x} ${c.y}${arc}${a.x} ${a.y}`,
    parameter(p: Vec) {
      const x = p.x - center.x,
        y = p.y - center.y;
      const cos = (u.x * x + u.y * y) / (rx * rx),
        sin = (v.x * x + v.y * y) / (ry * ry);
      // A projected snap has a well-defined angle. A pointer dragged far
      // off the curve should still project to its nearest sampled edge.
      if (Math.abs(Math.hypot(cos, sin) - 1) * Math.min(rx, ry) > 0.2) return;
      return (Math.atan2(sin, cos) / (Math.PI * 2) + 1) % 1;
    },
  };
}
