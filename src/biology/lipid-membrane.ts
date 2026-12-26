import {DiagramPainter} from "../graphics/diagram.js";
import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";

/** Flat patch centred at (x,y), or a vesicle of midline diameter width. */
export interface LipidMembraneMark extends DiagramPoint {
  type: "lipidMembrane";
  name?: string;
  width: number;
  height: number;
  count: number;
  form?: "patch" | "vesicle";
  leaflets?: "both" | "outer" | "inner";
  angle?: number;
  headRadius?: number;
  outerFill?: string;
  innerFill?: string;
  stroke?: string;
  strokeWidth?: number;
  tailWidth?: number;
  kink?: number;
  /** Open intervals along the patch or clockwise from 12 o'clock in a vesicle. */
  gaps?: {start: number; end: number}[];
  annotations?: DiagramAnnotation[];
}

export function membraneLayout(m: LipidMembraneMark) {
  const circular = m.form === "vesicle";
  if (circular && m.height >= m.width) throw new RangeError("Vesicle thickness must be less than its diameter");
  if (!Number.isInteger(m.count) || m.count < 1 || m.count > 500) throw new RangeError("Invalid lipid count");
  if (m.gaps?.some(g => g.start >= g.end)) throw new RangeError("Membrane gap must end after its start");
  const angle = (m.angle ?? 0) * Math.PI / 180, hs = m.height / 2;
  const pitch = (circular ? (m.width - m.height) * Math.PI : m.width) / m.count;
  const r = m.headRadius ?? Math.min(pitch * 0.43, m.height * 0.16);
  if (r * 4 >= m.height) throw new RangeError("Lipid heads must leave room for the two tails");
  const sw = m.strokeWidth ?? Math.min(1.2, r * .17);
  const lipids = [];
  for (let i=0; i<m.count; i++) {
    const t = (i + .5) / m.count;
    if (m.gaps?.some(g => g.start <= t && t <= g.end)) continue;
    const a = angle + (circular ? t * 2 * Math.PI : 0);
    const cos = Math.cos(a), sin = Math.sin(a);
    const at = (u: number, v: number) => {
      const x = circular ? u : u + (t - .5) * m.width;
      const y = circular ? v - m.width / 2 : v;
      return {x:x*cos - y*sin, y:x*sin + y*cos};
    };
    for (const sign of [-1, 1]) {
      const outer = sign < 0;
      if (m.leaflets && m.leaflets !== "both" && m.leaflets !== (outer ? "outer" : "inner")) continue;
      const head = at(0,sign*(hs-r));
      const tails = [-1, 1].map(side => {
        const dx = side * r * .42;
        const start = at(dx,sign*(hs - 1.7*r));
        const mid = at(dx,sign*(hs - 1.7*r)*.44);
        const tip = at(dx + (side === 1 ? r * (m.kink ?? .36) : 0),sign * r * .19);
        return {start,mid,tip};
      });
      lipids.push({index:i,outer,head,tails});
    }
  }
  return {lipids, r, sw};
}

export function lipidMembrane(m: LipidMembraneMark) {
  const {lipids,r,sw} = membraneLayout(m);
  const color = m.stroke ?? "#282828", pen = new DiagramPainter(sw);
  for (const {outer,head,tails} of lipids) {
    for (const {start,mid,tip} of tails) {
      pen.path("M"+start.x+","+start.y+"L"+mid.x+","+mid.y+"L"+tip.x+","+tip.y,
        m.tailWidth ?? Math.min(r*.25,sw*1.5),undefined,color,"round");
    }
    pen.circle(head.x,head.y,r,sw,outer ? m.outerFill ?? "#d5e5fa" : m.innerFill ?? "#ededed", color);
  }
  pen.annotate(m.annotations);
  return pen.group(m);
}
