import {DiagramPainter} from "../graphics/diagram.js";
import {ball} from "../apparatus/ball.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {latticeLayout} from "./lattice-geometry.js";
import type {LatticeNetworkMark} from "./lattice-types.js";
import {between} from "../graphics/diagram-vector.js";

export function latticeNetwork(m: LatticeNetworkMark) {
  const {layers, k, fs, sw, caption, guides} = latticeLayout(m),
    p = new DiagramPainter(sw * k);
  for (const {a, b} of guides) {
    p.path(
      "M" + [a.x, a.y] + "L" + [b.x, b.y],
      (m.layers!.strokeWidth ?? sw * 0.55) * k,
      undefined,
      "black",
      undefined,
      (m.layers!.dash ?? [4, 3]).map((d) => d * k),
    );
  }
  for (const {sites, bonds} of layers) {
    for (const {a, b, e} of bonds) {
      if (e.hollow) continue;
      p.path(
        "M" + [a.x, a.y] + "L" + [b.x, b.y],
        (e.strokeWidth ?? sw) * k,
        undefined,
        "black",
        "round",
        e.dash?.map((d) => d * k),
      );
    }
    for (const q of sites) {
      const s = q.style;
      ball(p, q, q.r, s.tone, (s.strokeWidth ?? (s.tone === "black" ? 0 : 0.9)) * k);
      if (s.dot) p.circle(q.x, q.y, s.dot * k, 0, "black");
    }
    for (const {a, b, e, length} of bonds)
      if (e.hollow && length > 0.001) {
        const trim = Math.min(0.46, (k * (e.strokeWidth ?? sw)) / length);
        const u = between(a, b, Math.max(trim, Math.min(0.49, (a.r * 0.89) / length)));
        const v = between(b, a, Math.max(trim, Math.min(0.49, (b.r * 0.93) / length)));
        const d = "M" + [u.x, u.y] + "L" + [v.x, v.y];
        p.path(d, (e.strokeWidth ?? sw) * k, undefined, "black", "round");
        p.path(d, (e.strokeWidth ?? sw) * k * 0.57, undefined, "white", "round");
      }
    for (const q of sites) offsetLabel(p, q.node.label, q, fs, 0, -q.r - fs * 0.75, q.r);
  }
  offsetLabel(p, m.caption, caption, fs, 0, fs * 0.86);
  p.annotate(m.annotations);
  return p.group(m);
}
