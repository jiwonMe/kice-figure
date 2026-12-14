import type {DiagramPainter} from "../graphics/diagram.js";
import type {Kit, P} from "./types.js";
import type {Cell, KitLayout} from "./layout.js";
import {chairGeometry, type Chair} from "./chair-geometry.js";
import {shades, label} from "./tokens.js";

const point = (p: P) => p.x + "," + p.y;
const edge = (row: P[]) => "M" + row.map(point).join("L") + "Z";

export function chairShadow(p: DiagramPainter, m: Kit, l: KitLayout) {
  const rx = l.radius + 0.867 * m.size,
    ry = Math.max(0.4, m.squash ?? 0.67) * rx * 1.116;
  const cx = l.ox,
    cy = l.oy + 0.269 * m.size;
  // Vega's radial paint is circular even in a wide oval. Use a short
  // grayscale ramp of concentric ellipses for the soft edge of the rug.
  for (let i = 0; i <= 18; i++) {
    const t = 1 - i * 0.01,
      dx = rx * t,
      dy = ry * t,
      shade = 254 - i;
    p.path(
      "M" + [cx - dx, cy] + "a" + [dx, dy, 0, 1, 0, dx * 2, 0] + "a" + [dx, dy, 0, 1, 0, -dx * 2, 0],
      0,
      "rgb(" + [shade, shade, shade] + ")",
    );
  }
}

export function drawChair(p: DiagramPainter, m: Kit, l: KitLayout, c: Cell) {
  const view = chairGeometry(m, l, c);
  const {a, b, rear} = view;
  const w = c.width * view.scale;
  const sw = m.tokenStroke ?? l.sw;
  const cloth = c.item.shade && shades[c.item.shade];
  const metal = "#212121";
  const tube = (points: P[], bend = 0.094, diameter = 0.045) => {
    let d = "M" + point(points[0]);
    const offset = (p: P, q: P) => {
      const k = Math.min(0.34, (w * bend) / (Math.hypot(q.x - p.x, q.y - p.y) || 1));
      return [p.x + k * (q.x - p.x), p.y + k * (q.y - p.y)].map((x) => +x.toFixed(3)).join(",");
    };
    for (let i = 1; i < points.length - 1; i++) {
      d += "L" + offset(points[i], points[i - 1]) + "Q" + point(points[i]) + " " + offset(points[i], points[i + 1]);
    }
    d += "L" + point(points.at(-1)!);
    p.path(d, diameter * w + sw, "none", metal, "round");
    p.path(d, Math.max(0.4 * sw, diameter * w - sw), "none", "white", "round");
  };
  const rest = (q: Chair["a"]) => {
    const lower = q.arm.map((v) => ({...v, y: v.y + w * 0.018}));
    p.path(edge(lower), sw, "#cbcbcb", metal);
    p.path(edge(q.arm), sw, "#fafafa", metal);
  };
  const brace = (q: Chair["a"]) => tube([q.pivot, rear ? q.nearFoot : q.farFoot, q.joint], 0.026, 0.035);
  const legs = [a.pivot, rear ? a.farFoot : a.nearFoot, rear ? b.farFoot : b.nearFoot, b.pivot];
  const back = () => {
    tube([a.back, a.top, b.top, b.back], 0.14, 0.051);
    p.path(
      edge([a.panel[0], a.panel[1], b.panel[1], b.panel[0]]),
      sw,
      cloth ??
        (rear
          ? "#bababa"
          : {
              gradient: "radial",
              x1: 0.5,
              y1: 0.46,
              r1: 0,
              x2: 0.5,
              y2: 0.46,
              r2: 0.66,
              stops: [
                {offset: 0, color: "#e9e9e9"},
                {offset: 1, color: "#cdcdcd"},
              ],
            }),
      metal,
    );
    if (rear) return;
    p.path("M" + point(a.hem) + "L" + point(b.hem), sw, "none", metal);
    if (c.item.text)
      label(p, m, {...c, ...view.label, width: w * 0.89}, l.fs, cloth === shades.ink ? "white" : "black");
  };
  const [far, near] = view.side === -1 ? [a, b] : [b, a];
  brace(far);
  rest(far);
  if (!rear) back();
  if (rear) brace(near);
  tube(legs, 0.125, 0.038);
  tube([a.back, a.front, b.front, b.back], 0.089);
  p.path(edge([...a.cloth, b.cloth[1], b.cloth[0]]), sw, cloth ?? "#d0d0d0", metal);
  if (!rear) brace(near);
  if (!rear) {
    const start = {x: near.nearFoot.x * 0.24 + near.pivot.x * 0.76, y: near.nearFoot.y * 0.24 + near.pivot.y * 0.76};
    tube([start, near.pivot], 0.09, 0.038);
  }
  if (rear) back();
  rest(near);
}
