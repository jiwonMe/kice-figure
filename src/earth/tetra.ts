import {DiagramPainter} from "../graphics/diagram.js";
import {offsetLabel} from "../graphics/diagram-label.js";
import {between} from "../graphics/diagram-vector.js";
import {distance} from "../graphics/routed-path.js";
import {tetraLayout} from "./tetra-geometry.js";
import {ball} from "../apparatus/ball.js";
import type {TetrahedralNetMark} from "./tetra-types.js";

export function tetrahedralNet(m: TetrahedralNetMark) {
  const {units, vertices, faces, rods, oxygen, center, dot, sw, fs, caption} = tetraLayout(m);
  const p = new DiagramPainter(sw);
  if (faces)
    for (const t of units) {
      p.path(t.path, sw, t.right ? (m.alternateFill ?? "white") : (m.faceFill ?? "#bebebe"));
      for (const v of t.points) p.line(t.x, t.y, v.x, v.y);
    }
  for (const v of vertices) ball(p, v, oxygen, m.oxygenTone ?? (faces ? "silver" : "light"), sw);
  for (const t of units) {
    const main = m.centerTone ?? (faces ? "silver" : "light");
    ball(p, t, center, t.right ? (m.alternateTone ?? (faces ? "light" : main)) : main, sw);
    if (rods)
      for (const v of t.points) {
        const len = distance(t, v);
        if (len < 0.0001) continue;
        const tip = between(v, t, Math.min(0.9, (oxygen * 0.92) / len));
        const path = "M" + [t.x, t.y] + "L" + [tip.x, tip.y],
          w = m.rodWidth ?? m.radius * 0.146;
        p.path(path, w, undefined, "black", "round");
        p.path(path, w * 0.61, undefined, "white", "round");
      }
    if (dot) p.circle(t.x, t.y, dot, 0, "black");
  }
  offsetLabel(p, m.caption, caption, fs, 0, fs * 0.86);
  p.annotate(m.annotations);
  return p.group(m);
}
