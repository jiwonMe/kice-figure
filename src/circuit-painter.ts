import type {Mark} from "vega";
import type {CircuitPoint, CircuitText} from "./circuit-types.js";

const value = <const T>(v: T) => ({value: v});
export const coord = ({x, y}: CircuitPoint) => x + "," + y;
export const polyline = (points: CircuitPoint[]) => "M" + points.map(coord).join("L");

/** Emit ordinary Vega marks so circuit symbols also work in print and portable SVG. */
export class CircuitPainter {
  readonly marks: Mark[] = [];
  private readonly ends = new Map<string, {width: number; shared: boolean}>();

  constructor(
    readonly node: (id: string) => CircuitPoint,
    public strokeWidth: number
  ) {}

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

  path(d: string, width = this.strokeWidth, fill?: string, stroke = "black", cap?: "round" | "butt") {
    this.marks.push({
      type: "path",
      encode: {
        update: {
          path: value(d),
          fill: value(fill ?? null),
          stroke: value(width ? stroke : null),
          strokeWidth: value(width),
          ...(cap && {strokeCap: value(cap)}),
          strokeJoin: value("round")
        }
      }
    });
  }

  line(x1: number, y1: number, x2: number, y2: number, width = this.strokeWidth, color = "black") {
    this.path(`M${x1},${y1}L${x2},${y2}`, width, undefined, color);
  }

  rect(x: number, y: number, w: number, h: number, width = this.strokeWidth, fill?: string, stroke?: string) {
    this.path(`M${x},${y}h${w}v${h}h${-w}Z`, width, fill, stroke);
  }

  circle(x: number, y: number, r: number, width = this.strokeWidth, fill?: string, stroke = "black") {
    this.marks.push({
      type: "symbol",
      encode: {
        update: {
          x: value(x),
          y: value(y),
          shape: value("circle"),
          size: value(4 * r * r),
          fill: value(fill ?? null),
          stroke: value(width ? stroke : null),
          strokeWidth: value(width)
        }
      }
    });
  }

  text(x: number, y: number, text: string, style: Partial<CircuitText> = {}) {
    if (!text) return;
    if (style.haloWidth) {
      this.text(x, y, text, {...style, haloWidth: undefined, stroke: "white", strokeWidth: style.haloWidth});
    }
    const font = style.font ?? (/\p{Script=Hangul}/u.test(text) ? "kice:gothic" : "kice:math");
    const size = style.fontSize ?? 26;
    this.marks.push({
      type: "text",
      encode: {
        update: {
          x: value(x),
          y: value(y),
          align: value(style.align ?? "center"),
          baseline: value("middle"),
          font: value(font),
          fontSize: value(size),
          text: value(style.italic ? "*" + text + "*" : text),
          fill: value(style.fill ?? "black"),
          ...(style.stroke && {stroke: value(style.stroke), strokeWidth: value(style.strokeWidth ?? 1)})
        }
      }
    });
  }

  arrow(a: CircuitPoint, b: CircuitPoint, width = this.strokeWidth, length = 11, span = 7, double = false) {
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    if (!distance) throw new RangeError("Circuit arrow needs distinct endpoints");
    const ux = (b.x - a.x) / distance,
      uy = (b.y - a.y) / distance;
    const h = Math.min(length, distance / (double ? 2 : 1));
    const head = (tip: CircuitPoint, sign: number) => {
      const x = tip.x - sign * ux * h,
        y = tip.y - sign * uy * h;
      this.path(
        `M${tip.x},${tip.y}L${x - (uy * span) / 2},${y + (ux * span) / 2}l${sign * ux * h * 0.22 + (uy * span) / 2},${sign * uy * h * 0.22 - (ux * span) / 2}L${x + (uy * span) / 2},${y - (ux * span) / 2}Z`,
        0,
        "black"
      );
    };
    this.line(
      a.x + (double ? (ux * h) / 2 : 0),
      a.y + (double ? (uy * h) / 2 : 0),
      b.x - (ux * h) / 2,
      b.y - (uy * h) / 2,
      width
    );
    head(b, 1);
    if (double) head(a, -1);
  }
}
