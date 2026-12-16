import {printLabelWidth} from "../print/typography.js";
import {diagramText} from "./diagram-text.js";
import {bindText} from "../print/text-source.js";
import type {Gradient, GroupMark, Mark, RadialGradient} from "vega";
import {northPath} from "./diagram-vector.js";
import {calloutGeometry} from "./callout.js";
import type {DiagramPoint, DiagramText, DiagramAnnotation, DiagramBox} from "./diagram-types.js";

const value = <const T>(v: T) => ({value: v});

/** Common print primitives. All positions are local to the authored mark. */
export class DiagramPainter {
  readonly marks: Mark[] = [];
  constructor(public strokeWidth: number) {}

  group({x, y, name}: DiagramPoint & {name?: string}): GroupMark {
    return {
      type: "group",
      ...(name && {name}),
      encode: {update: {x: value(x), y: value(y)}},
      marks: this.marks,
    };
  }

  /** Include all pieces of a multi-line label or formula in the same edit. */
  label(owner: object, key: string, paint: () => void) {
    const start = this.marks.length;
    paint();
    bindText(this.marks, start, owner, key);
  }

  annotate(notes: DiagramAnnotation[] | undefined, width = this.strokeWidth, boxWidth = 1.1) {
    for (const note of notes ?? []) {
      if (!("kind" in note)) {
        if (note.box) this.frame(note.x, note.y, note.box, boxWidth);
        const start = this.marks.length;
        const lines = note.text.split("\n");
        const angle = ((note.angle ?? 0) * Math.PI) / 180,
          leading = note.leading ?? (note.fontSize ?? 26) * 1.24;
        const side = note.align === "left" ? -1 : note.align === "right" ? 1 : 0;
        const size = note.fontSize ?? 26;
        const dx = note.box && side ? side * (note.box.width / 2 - Math.min(note.box.width * 0.12, size * 0.45)) : 0;
        lines.forEach((line, i) => {
          const d = (i - (lines.length - 1) / 2) * leading;
          if (
            !angle &&
            !note.font &&
            !note.italic &&
            !note.fill &&
            !note.stroke &&
            !note.haloWidth &&
            (note.box || !note.align || note.align === "center") &&
            /\\(?:frac|vec)\{/.test(line)
          ) {
            const cx = dx ? note.x + dx - (side * printLabelWidth(line, size)) / 2 : note.x;
            diagramText(this, cx, note.y + d, line, size);
          } else
            this.text(
              note.x + dx * Math.cos(angle) - d * Math.sin(angle),
              note.y + dx * Math.sin(angle) + d * Math.cos(angle),
              line,
              note,
            );
        });
        bindText(this.marks, start, note, "text", note.box ? "block" : "anchor");
      } else if (note.kind === "north") this.path(northPath(note, {x: note.x2, y: note.y2}), note.strokeWidth ?? width);
      else if (note.kind === "arrow")
        this.arrow(
          note,
          {x: note.x2, y: note.y2},
          note.strokeWidth ?? width,
          note.headLength,
          note.headWidth,
          note.double,
        );
      else
        this.marks.push({
          type: "rule",
          encode: {
            update: {
              x: {value: note.x},
              y: {value: note.y},
              x2: {value: note.x2},
              y2: {value: note.y2},
              stroke: {value: "black"},
              strokeWidth: {value: note.strokeWidth ?? width},
              ...(note.dash && {strokeDash: {value: note.dash}}),
            },
          },
        });
    }
  }

  path(
    d: string,
    width = this.strokeWidth,
    fill?: string | Gradient,
    stroke = "black",
    cap?: "round" | "butt" | "square",
    dash?: number[],
    opacity?: number,
    style?: {
      dashOffset?: number;
      strokeJoin?: "round" | "miter" | "bevel";
      strokeOpacity?: number;
      fillOpacity?: number;
    },
  ) {
    this.marks.push({
      type: "path",
      encode: {
        update: {
          path: value(d),
          fill: typeof fill === "object" ? value(fill) : value(fill ?? null),
          stroke: value(width ? stroke : null),
          strokeWidth: value(width),
          ...(dash && {strokeDash: value(dash)}),
          ...(opacity !== undefined && {opacity: value(opacity)}),
          ...(cap && {strokeCap: value(cap)}),
          strokeJoin: value(style?.strokeJoin ?? "round"),
          ...(style?.dashOffset !== undefined && dash?.length && {strokeDashOffset: value(style.dashOffset)}),
          ...(style?.strokeOpacity !== undefined && {strokeOpacity: value(style.strokeOpacity)}),
          ...(style?.fillOpacity !== undefined && {fillOpacity: value(style.fillOpacity)}),
        },
      },
    });
  }

  line(x1: number, y1: number, x2: number, y2: number, width = this.strokeWidth, color = "black", dash?: number[]) {
    this.path(`M${x1},${y1}L${x2},${y2}`, width, undefined, color, undefined, dash);
  }

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    width = this.strokeWidth,
    fill?: string | Gradient,
    stroke?: string,
  ) {
    this.path(`M${x},${y}h${w}v${h}h${-w}Z`, width, fill, stroke);
  }

  frame(x: number, y: number, box: DiagramBox, strokeWidth = 1.1, fill = "white", stroke?: string) {
    const {width: w, height: h, corner = 0} = box;
    if (box.tail) return this.path(calloutGeometry({x, y}, box).d, strokeWidth, fill, stroke);
    const r = Math.max(0, Math.min(w / 2, h / 2, corner));
    if (!r) this.rect(x - w / 2, y - h / 2, w, h, strokeWidth, fill, stroke);
    else {
      const l = x - w / 2,
        t = y - h / 2,
        right = l + w,
        bottom = t + h;
      this.path(
        `M${l + r},${t}H${right - r}q${r},0 ${r},${r}V${bottom - r}q0,${r} ${-r},${r}H${l + r}q${-r},0 ${-r},${-r}V${t + r}q0,${-r} ${r},${-r}Z`,
        strokeWidth,
        fill,
        stroke,
      );
    }
  }

  circle(x: number, y: number, r: number, width = this.strokeWidth, fill?: string | RadialGradient, stroke = "black") {
    this.marks.push({
      type: "symbol",
      encode: {
        update: {
          x: value(x),
          y: value(y),
          shape: value("circle"),
          size: value(4 * r * r),
          fill: typeof fill === "object" ? value(fill) : value(fill ?? null),
          stroke: value(width ? stroke : null),
          strokeWidth: value(width),
        },
      },
    });
  }

  text(
    x: number,
    y: number,
    text: string,
    style: Partial<DiagramText> = {},
    owner: object = style,
    key: string | number = "text",
  ) {
    if (!text) return;
    const start = this.marks.length;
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
          ...(style.angle && {angle: value(style.angle)}),
          fontSize: value(size),
          text: value(style.italic ? "*" + text + "*" : text),
          fill: value(style.fill ?? "black"),
          ...(style.stroke && {stroke: value(style.stroke), strokeWidth: value(style.strokeWidth ?? 1)}),
        },
      },
    });
    bindText(this.marks, start, owner, key);
  }

  arrow(
    a: DiagramPoint,
    b: DiagramPoint,
    width = this.strokeWidth,
    length = 11,
    span = 7,
    double = false,
    color = "black",
    dash?: number[],
    shaft?: (from: DiagramPoint, to: DiagramPoint) => void,
  ) {
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    if (!distance) throw new RangeError("An arrow needs distinct endpoints");
    const ux = (b.x - a.x) / distance,
      uy = (b.y - a.y) / distance;
    const h = Math.min(length, distance / (double ? 2 : 1));
    const head = (tip: DiagramPoint, sign: number) => {
      const x = tip.x - sign * ux * h,
        y = tip.y - sign * uy * h;
      this.path(
        `M${tip.x},${tip.y}L${x - (uy * span) / 2},${y + (ux * span) / 2}l${sign * ux * h * 0.22 + (uy * span) / 2},${sign * uy * h * 0.22 - (ux * span) / 2}L${x + (uy * span) / 2},${y - (ux * span) / 2}Z`,
        0,
        color,
      );
    };
    const from = {x: a.x + (double ? (ux * h) / 2 : 0), y: a.y + (double ? (uy * h) / 2 : 0)};
    const to = {x: b.x - (ux * h) / 2, y: b.y - (uy * h) / 2};
    if (shaft) shaft(from, to);
    else this.line(from.x, from.y, to.x, to.y, width, color, dash);
    head(b, 1);
    if (double) head(a, -1);
  }
}

/** Append notes once at the panel-group level, including multi-panel formulas. */
export function annotatedGroup(group: GroupMark, notes?: DiagramAnnotation[]) {
  if (!notes?.length) return group;
  const p = new DiagramPainter(1);
  p.annotate(notes);
  return {...group, marks: [...(group.marks ?? []), ...p.marks]};
}
