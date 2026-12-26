export interface DiagramPoint {
  x: number;
  y: number;
}
export interface DiagramText {
  text: string;
  fontSize?: number;
  font?: string;
  italic?: boolean;
  /** Clockwise rotation about the text anchor. */
  angle?: number;
  align?: "left" | "center" | "right";
  fill?: string;
  haloWidth?: number;
  stroke?: string;
  strokeWidth?: number;
}
export type DiagramLabel = string | (DiagramText & {dx?: number; dy?: number});
export interface DiagramBox {
  width: number;
  height: number;
  corner?: number;
  /** Tip relative to the box centre. The base slides from left to right or top to bottom. */
  tail?: DiagramPoint & {at?: number; width?: number; bend?: number};
}
export type DiagramAnnotation =
  | (DiagramPoint & DiagramText & {box?: DiagramBox; leading?: number})
  /** Cartographic north symbol, from its base to its tip. */
  | (DiagramPoint & {kind: "north"; x2: number; y2: number; strokeWidth?: number})
  | (DiagramPoint & {kind: "line"; x2: number; y2: number; dash?: number[]; strokeWidth?: number})
  | (DiagramPoint & {
      kind: "arrow";
      x2: number;
      y2: number;
      headLength?: number;
      headWidth?: number;
      double?: boolean;
      strokeWidth?: number;
    });

export interface DiagramGuide<Anchor> {
  from: Anchor;
  to: Anchor;
  /** `lengthArc` is the dashed arc over a side with its length written in the gap. */
  kind?: "line" | "arrow" | "double" | "dimension" | "lengthArc" | "spring" | "wave";
  stroke?: string;
  /** Repeated shape amplitude, count and length of either straight end. */
  radius?: number;
  coils?: number;
  lead?: number;
  /** Start a repeated shape on the other side, or bulge an automatic length arc to the right of travel. */
  invert?: boolean;
  baseline?: number;
  axis?: "x" | "y" | "aligned";
  extension?: number;
  /** Gap behind a dimension label, in drawing units along the arrow. */
  gap?: number;
  strokeWidth?: number;
  dash?: number[];
  headSize?: number;
  /** Signed sagitta at the midpoint of the chord. Positive is down for rightward lines.
   * A length arc without it chooses a height that clears its label. */
  bend?: number;
  label?: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
}
export interface DiagramAngleGuide<Anchor> {
  vertex: Anchor;
  from: Anchor;
  to: Anchor;
  radius: number;
  square?: boolean;
  haloWidth?: number;
  label?: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
}
