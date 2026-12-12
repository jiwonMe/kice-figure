import type {RadialGradient} from "vega";
import type {CircuitPainter} from "./circuit-painter.js";

type Offset = {dx: number; dy: number};

/** The anode is at the centre of the envelope, the cathode at the vertex of the plate.
 * Offsets for the light beam and leaders use the anode as origin and face the plate. */
export interface ExtraComponent {
  kind: "phototube";
  id: string;
  ports: {anode: string; cathode: string};
  radius: number;
  strokeWidth?: number;
  anodeRadius?: number;
  anodeStyle?: "dot" | "sphere";
  plateWidth?: number;
  plateSpan?: number;
  /** Angle in degrees on the plate. Zero is its connection to the lead. */
  plateLeader?: Offset & {angle?: number};
  light?: {
    source: Offset;
    target: Offset;
    strokeWidth?: number;
    headLength?: number;
    headWidth?: number;
    lamp?: boolean;
    leader?: Offset;
  };
}

const collector: RadialGradient = {
  gradient: "radial",
  x1: 0.5,
  y1: 0.5,
  r1: 0,
  x2: 0.5,
  y2: 0.5,
  r2: 0.5,
  stops: [
    {offset: 0, color: "#fff"},
    {offset: 1, color: "#c8c8c8"}
  ]
};

export function drawExtra(c: ExtraComponent, p: CircuitPainter): void {
  const a = p.node(c.ports.anode),
    b = p.node(c.ports.cathode);
  const {radius, anodeRadius = 7.5, plateWidth = 2.5, plateSpan = 130} = c;
  const rx = Math.hypot(b.x - a.x, b.y - a.y);
  if (rx <= anodeRadius || rx >= radius)
    throw new RangeError("phototube cathode must be between the collector and the envelope");
  const ux = (b.x - a.x) / rx,
    uy = (b.y - a.y) / rx;
  const at = (x: number, y: number) => [a.x + ux * x - uy * y, a.y + uy * x + ux * y] as const;
  const point = ({dx, dy}: Offset) => at(dx, dy);
  const ry = rx * 1.02;
  const plate = (t: number) => at(rx * Math.cos(t), ry * Math.sin(t));
  const half = (plateSpan * Math.PI) / 360;
  p.circle(a.x, a.y, radius);
  p.path(`M${plate(-half)}A${rx},${ry},${(Math.atan2(uy, ux) * 180) / Math.PI},0,1,${plate(half)}`, plateWidth);
  if (c.plateLeader) {
    const {dx, dy, angle} = c.plateLeader;
    const t = angle === undefined ? Math.atan2(dy / ry, dx / rx) : (angle * Math.PI) / 180;
    p.line(...point(c.plateLeader), ...plate(Math.max(-half, Math.min(half, t))), 1);
  }
  if (c.anodeStyle === "dot") p.circle(a.x, a.y, anodeRadius, 0, "black");
  else
    p.marks.push({
      type: "symbol",
      encode: {
        update: {
          x: {value: a.x},
          y: {value: a.y},
          shape: {value: "circle"},
          size: {value: 4 * anodeRadius ** 2},
          stroke: {value: "black"},
          strokeWidth: {value: 1},
          fill: {value: collector}
        }
      }
    });

  if (!c.light) return;
  const {source, target, strokeWidth = 1.5, headLength = 14, headWidth = 8, lamp, leader} = c.light;
  const [x, y] = point(source),
    [tx, ty] = point(target);
  const length = Math.hypot(tx - x, ty - y);
  if (length <= headLength) throw new RangeError("phototube light beam is shorter than its arrowhead");
  const dx = (tx - x) / length,
    dy = (ty - y) / length;
  const beam = (s: number, t: number) => [x + s * dx - t * dy, y + s * dy + t * dx] as const;
  if (lamp) {
    p.path(`M${beam(-3, -10)}L${beam(-33, -10)}L${beam(-33, 10)}L${beam(-3, 10)}Z`, 1, "white");
    p.path(`M${beam(-33, -7)}L${beam(-40, -7)}L${beam(-40, 7)}L${beam(-33, 7)}Z`, 1, "white");
  }
  for (const offset of lamp ? [-5, 5] : [0]) {
    const [x1, y1] = beam(0, offset),
      [x2, y2] = beam(length, offset);
    p.arrow({x: x1, y: y1}, {x: x2, y: y2}, strokeWidth, headLength, headWidth);
  }
  if (leader) p.line(...point(leader), ...beam(length * 0.45, lamp ? -5 : 0), 1);
}
