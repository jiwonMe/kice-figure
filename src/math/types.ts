/** A KICEDraw sheet placed on the artboard. The drawing height follows its
 * frame. Width is in page units. @printWidthMm in the source controls the
 * physical scale of lines, marks and labels independently. */
export interface MathDiagramMark {
  type: "mathDiagram";
  name?: string;
  x: number;
  y: number;
  width: number;
  dsl: string;
}

export type Vec = {x: number; y: number};
export type Frame = Vec & {width: number; height: number};
export type Diagnostic = {code: string; line: number; objectId?: string; message: string};
export type VectorShape =
  | {
      kind: "path";
      d: string;
      gradient?: import("vega").RadialGradient;
      stroke?: string;
      fill?: string;
      sw: number;
      fillOpacity?: number;
      strokeOpacity?: number;
      dash?: number[];
    }
  | {
      kind: "text";
      x: number;
      y: number;
      value: string;
      size: number;
      align: "left" | "center" | "right";
      baseline: "top" | "bottom" | "alphabetic" | "middle";
      italic: boolean;
      angle: number;
      fill?: string;
    };

export type MathScene = {
  width: number;
  height: number;
  widthMm: number;
  heightMm: number;
  items: VectorShape[];
  warnings: Diagnostic[];
  count: number;
  singleLabel?: Frame;
  renderer: "upmath" | "mathjax";
  fallback?: boolean;
};

export type MathInspection = {
  points: Record<string, Vec>;
  paths: Record<string, string>;
  /** Hidden supports revealed only while interacting with a dependent point. */
  guides?: Record<string, string>;
  /** Resolved fill seed positions, independent of the visible handle offset. */
  seeds?: Record<string, Vec>;
  parameters?: Record<string, Vec[]>;
  labels: Record<string, Frame>;
  frame?: Frame;
};
