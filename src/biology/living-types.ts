import type {DiagramAnnotation} from "../graphics/diagram-types.js";

/** Filament lengths are fractions of the distance between the two Z lines. */
export interface SarcomereMark {
  type: "sarcomere";
  name?: string;
  annotations?: DiagramAnnotation[];
  x: number; y: number; width: number; height: number;
  thin: number; thick: number;
  rows?: number; fontSize?: number;
  thinWidth?: number; thickWidth?: number; midlineWidth?: number; zWidth?: number;
  endLabels?: [string, string];
  spanLabel?: string;
  /** With "bands", regionLabels name either I-band segment, the A band and the H zone. */
  measure?: "regions" | "filament" | "bands";
  thickStroke?: string;
  regionLabels?: [string, string, string];
  dimensionGap?: number; labelGap?: number;
  endLabelGap?: number; regionGap?: number;
}

/** Starts and ends are fractions of a common row width. */
export interface LocusTrackMark {
  type: "locusTrack";
  name?: string;
  annotations?: DiagramAnnotation[];
  x: number; y: number; width: number; rowHeight: number;
  rowGap?: number; fontSize?: number; strokeWidth?: number;
  sites: string[];
  siteLayout: {start: number; pitch: number; width: number};
  promoter: {start: number; end: number};
  rows: {sites: string[]; gene: string}[];
  siteFill?: string; promoterFill?: string;
}

export type Clade = string | [Clade, Clade, ...Clade[]];
export interface CladogramMark {
  type: "cladogram";
  name?: string;
  annotations?: DiagramAnnotation[];
  x: number; y: number; width: number; height: number;
  tree: [Clade, Clade, ...Clade[]];
  /** Upward sloping branches by default, or right-facing rectangular branches. */
  layout?: "diagonal" | "horizontal";
  stem?: number; fontSize?: number; labelGap?: number; strokeWidth?: number;
}
