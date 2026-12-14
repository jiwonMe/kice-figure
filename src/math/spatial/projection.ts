import {pointLabel, tidy, type directions} from "../source.js";

type Position = (typeof directions)[number];
export type Label = [Position, number?, number?, string?];
export type ProjectedSheet = {
  // World coordinates in the drawing plane. Printed sizes remain independent.
  frame: [number, number, number, number];
  mm: number;
  labels?: Record<string, Label>;
};

export const expr = (expression: string) => "$" + "{" + expression + "}";
export const hidden = "lineDash=[4.4,3], lineWidth=1.06";

/** Generate ordinary KICEDraw source, including the constructions a teacher
 * can select later. Only the three basis vectors are projected here.
 * ClassGeo builds the remaining vertices, sections, edges and labels. */
export class Projection {
  private notes: string[] = [];
  private body: string[] = [];
  private readonly spec: ProjectedSheet;
  constructor(spec: ProjectedSheet) {
    this.spec = spec;
  }
  dimension(key: string, title: string, value: number) {
    this.body.push("# " + key + ": " + title, "@let: " + key + " = " + tidy(value));
  }
  define(key: string, value: string) {
    this.body.push("@let: " + key + " = " + value);
  }
  drag(ids: string, variable: string, tracks?: string) {
    this.body.push("# drag " + ids + ": " + variable + (tracks ? " along " + tracks : ""));
  }
  annotation(id: string, fields: string) {
    this.notes.push("ann_" + id + ": Annotation(" + id + ", visible=true, " + fields + ")");
  }
  comment(line: string) {
    this.notes.push(line);
  }
  note(id: string, source: string) {
    this.notes.push(id + ": " + source);
  }
  // Curves and fills in the portable DSL require numeric coordinates.
  // Share the same translation with them when the anchor is dragged.
  origin(id: string, label?: Label) {
    this.dimension("originX", id + " 위치 X", 0);
    this.dimension("originY", id + " 위치 Y", 0);
    this.point(id, "FreePoint(" + expr("originX") + ", " + expr("originY") + ")", label);
  }
  point(id: string, source: string, label?: Label) {
    this.body.push(id + ": " + source);
    const style = this.spec.labels?.[id] ?? label;
    if (!style) return this.annotation(id, "pointSize=0");
    const [position, gap = 9, size = 0, text = pointLabel(id)] = style;
    this.annotation(
      id,
      "pointSize=" +
        size +
        ', label="' +
        text +
        '", labelPosition="' +
        position +
        '", labelDistance=' +
        gap +
        ", labelSize=34",
    );
  }
  path(id: string, source: string, style = "lineWidth=2.08") {
    this.body.push(id + ": " + source);
    this.annotation(id, style);
  }
  project(id: string, origin: string, [x, y]: [number, number], dimension: string, label?: Label) {
    const length = tidy(Math.hypot(x, y));
    this.point(
      id,
      "VectorOffset(" +
        origin +
        ", ux=" +
        tidy(x) +
        ", uy=" +
        tidy(y) +
        ", offset=" +
        expr(length === 1 ? dimension : length + "*(" + dimension + ")") +
        ")",
      label,
    );
  }
  translate(id: string, base: string, from: string, to: string, label?: Label) {
    this.point(id, "TranslatePoint(" + base + " by " + from + " -> " + to + ")", label);
  }
  segment(a: string, b: string, style?: string) {
    this.path(a + b, "Segment(" + a + " -> " + b + ")", style);
  }
  edges(solid: string[], dashed: string[] = []) {
    for (const [a, b] of solid) this.segment(a, b);
    for (const [a, b] of dashed) this.segment(a, b, hidden);
  }
  finish(title: string) {
    const {mm, frame} = this.spec;
    const [x, y, w, h] = frame.map(tidy);
    return [
      "# " + title,
      '@version: "1.1.0"',
      "@printWidthMm: " + mm,
      "@frame: x=" + x + ", y=" + y + ", width=" + w + ", height=" + h,
      ...this.body,
      "---annotations---",
      ...this.notes,
    ].join("\n");
  }
}
