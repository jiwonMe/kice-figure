/** A directed graph drawn between the boundaries of positioned circular nodes. */
export interface NodeLinkMark {
  type: "nodeLink";
  name?: string;
  nodes: {data: string; id?: string; x?: string; y?: string; label?: string};
  edges: {data: string; source?: string; target?: string; label?: string; lane?: string};
  radius: number;
  /** Signed displacement toward the left-hand side of each directed edge. */
  laneOffset?: number;
  gap?: number;
  labelOffset?: number;
  fontSize?: number;
  nodeFontSize?: number;
  nodeStrokeWidth?: number;
  strokeWidth?: number;
  head?: {width?: number; length?: number};
  criticismKey?: CriticismKey;
}

/** In KICE criticism diagrams the key explains all edge IDs and illustrates the first one. */
export interface CriticismKey {
  x: number;
  y: number;
  width: number;
  height: number;
  exampleY: number;
  exampleHeight: number;
  fontSize?: number;
  exampleFontSize?: number;
  separator?: number;
  sampleSpan?: number;
  sampleDy?: number;
  captionInset?: number;
  captionDy?: number;
  captionLineHeight?: number;
}
