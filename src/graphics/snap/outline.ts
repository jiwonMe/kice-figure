import svgpath from "svgpath";
import type {DiagramPoint as Vec} from "../diagram-types.js";
import {circleEdge, closestPoint, type Edge} from "./edges.js";
const mid = (a: Vec, b: Vec) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
const sq = (p: Vec, a: Vec) => (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
const tau = 2 * Math.PI;
type Arc = ["A", number, number, number, number, number, number, number];

// Convert SVG endpoint notation to a directed center sweep. Retain exact
// circular arcs, including semicircles with small exporter rounding errors.
function arc(a: Vec, s: Arc, tol: number, emit: (edge: Edge) => void) {
  const [, rx, ry, degrees, big, forward, x, y] = s,
    b = {x, y};
  if (sq(a, b) < 1e-14) return;
  if (!rx || !ry) return emit({a, b});
  const angle = (degrees * Math.PI) / 180,
    co = Math.cos(angle),
    si = Math.sin(angle);
  const u = ((a.x - x) * co + (a.y - y) * si) / (2 * rx);
  const v = ((a.y - y) * co - (a.x - x) * si) / (2 * ry);
  const l = Math.hypot(u, v),
    adjust = Math.max(l, 1);
  const r = rx * adjust,
    t = ry * adjust;
  const h = (big === forward ? -1 : 1) * (1 - l < 1e-7 ? 0 : Math.sqrt(1 - l * l) / l);
  const ox = v * h,
    oy = -u * h;
  const center = {x: (a.x + x) / 2 + r * co * ox - t * si * oy, y: (a.y + y) / 2 + r * si * ox + t * co * oy};
  const start = Math.atan2(v / adjust - oy, u / adjust - ox);
  const end = Math.atan2(-v / adjust - oy, -u / adjust - ox);
  const delta = end - start;
  const sweep = forward ? (delta < 0 ? delta + tau : delta) : delta > 0 ? delta - tau : delta;
  if (Math.abs(r - t) < 1e-6) return emit(circleEdge(center, r, start + angle, sweep));
  // Bound sagitta by the larger radius before the affine transformation.
  const count = Math.min(4096, Math.max(2, Math.ceil(Math.abs(sweep) * Math.sqrt(Math.max(r, t) / (8 * tol)))));
  for (let i = 1; i <= count; i++) {
    const phase = start + (sweep * i) / count,
      c = Math.cos(phase),
      d = Math.sin(phase);
    const p = i === count ? b : {x: center.x + r * co * c - t * si * d, y: center.y + r * si * c + t * co * d};
    emit({a, b: p});
    a = p;
  }
}

/** In the point's own coordinate system. Never bridge independent
 * subpaths, open endpoints or discontinuities. */
export function outlineEdges(d: string, tolerance = 0.02): Edge[] {
  const path = svgpath(d).abs().unshort();
  if (path.err) return [];
  const list: Edge[] = [];
  const tol = Math.max(tolerance, 0.00001);
  const emit = (e: Edge) => {
    if (list.length < 50000 && (e.arc || sq(e.a, e.b) > 1e-14)) list.push(e);
  };
  function cubic(a: Vec, p: Vec, q: Vec, b: Vec, depth = 0) {
    if (list.length >= 50000) return;
    const e = {a, b};
    if (depth >= 14 || Math.max(sq(closestPoint(e, p), p), sq(closestPoint(e, q), q)) <= tol * tol) return emit(e);
    const u = mid(a, p),
      v = mid(p, q),
      w = mid(q, b);
    const left = mid(u, v),
      right = mid(v, w),
      split = mid(left, right);
    cubic(a, u, left, split, depth + 1);
    cubic(split, right, w, b, depth + 1);
  }
  let from: Vec = {x: 0, y: 0};
  path.iterate((s, _, x, y) => {
    if (list.length >= 50000) return;
    const a = {x, y};
    switch (s[0]) {
      case "M":
        from = {x: s[1], y: s[2]};
        break;
      case "L":
        emit({a, b: {x: s[1], y: s[2]}});
        break;
      case "H":
        emit({a, b: {x: s[1], y}});
        break;
      case "V":
        emit({a, b: {x, y: s[1]}});
        break;
      case "Z":
      case "z":
        emit({a, b: from});
        break;
      case "C":
        cubic(a, {x: s[1], y: s[2]}, {x: s[3], y: s[4]}, {x: s[5], y: s[6]});
        break;
      case "Q": {
        const [, cx, cy, ex, ey] = s;
        cubic(
          a,
          {x: (x + 2 * cx) / 3, y: (y + 2 * cy) / 3},
          {x: (ex + 2 * cx) / 3, y: (ey + 2 * cy) / 3},
          {x: ex, y: ey},
        );
        break;
      }
      case "A":
        arc(a, s, tol, emit);
        break;
    }
  });
  return list;
}
