import {DiagramPainter} from "../graphics/diagram.js";
import type {CircuitPoint} from "./circuit-types.js";

export const coord = ({x, y}: CircuitPoint) => x + "," + y;
export const polyline = (points: CircuitPoint[]) => "M" + points.map(coord).join("L");

export class CircuitPainter extends DiagramPainter {
  private readonly ends = new Map<string, {width: number; shared: boolean}>();

  constructor(
    readonly node: (id: string) => CircuitPoint,
    strokeWidth: number
  ) { super(strokeWidth); }

  lead(points: (CircuitPoint & {id?: string})[], width = this.strokeWidth) {
    // Only node IDs establish connectivity. Interior bends, device terminals
    // and coincident but unconnected nodes must not acquire a shared cap.
    for (const {id} of [points[0], points[points.length - 1]]) {
      if (id === undefined) continue;
      const prev = this.ends.get(id);
      this.ends.set(id, {width: Math.min(prev?.width ?? width, width), shared: !!prev});
    }
    this.path(polyline(points), width);
  }

  // SVG line joins only cover bends within one path. Complete the same
  // round join under separate leads without extending their free ends.
  wireJoins() {
    const joins = new CircuitPainter(this.node, this.strokeWidth);
    for (const [id, {width, shared}] of this.ends) {
      if (!shared) continue;
      const {x, y} = this.node(id);
      joins.circle(x, y, width / 2, 0, "black");
    }
    return joins.marks;
  }

  // The ends of a winding turn away from the lead at an angle.
  conductor(d: string, width = this.strokeWidth) {
    this.path(d, width, undefined, "black", "round");
  }
}
