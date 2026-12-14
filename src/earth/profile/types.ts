import type {OffsetLabel} from "../../graphics/diagram-label.js";
import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";

export const maxSites = 300;
export const maxLevels = 30;
export const maxArrows = 20;

/** Handle offsets as fractions of the distance and elevation difference
 * to the adjacent point. The crest follows edits of either endpoint. */
export type SlopeControl = {run: number; rise: number};
export type WindSpan = {
  /** Arc-length fractions along this slope, always from left to right. */
  start: number;
  end: number;
  /** Optional ID of a later slope's left site, to continue over a ridge. */
  endSite?: string;
  gap?: number;
};
export type ProfileSite = {
  id: string;
  /** Fraction across the cross section. Elevation is in the author's units. */
  at: number;
  elevation: number;
  incoming?: SlopeControl;
  outgoing?: SlopeControl;
  dot?: boolean;
  label?: OffsetLabel;
  note?: OffsetLabel;
  measure?: {
    kind: "drop" | "dimension";
    square?: boolean;
    label?: OffsetLabel;
    strokeWidth?: number;
  };
  /** Spans to the next point. Absent = automatic, empty = no wind here. */
  arrows?: WindSpan[];
};
export type ElevationLevel = {
  label?: OffsetLabel;
  reach?: "first" | "last" | "edge";
  dash?: number[];
  strokeWidth?: number;
} & ({elevation: number; site?: never} | {site: string; elevation?: never});
export interface TerrainProfileMark extends DiagramPoint {
  type: "terrainProfile";
  name?: string;
  width: number;
  height: number;
  /** Numeric limits. A symbolic diagram can use 0…3 with h, 2h, 3h. */
  datum?: number;
  ceiling: number;
  /** Maximum decimal places printed for height tokens. */
  labelDigits?: number;
  points: ProfileSite[];
  axis?: {title?: OffsetLabel; zero?: OffsetLabel};
  ground?: boolean;
  /** Dash pattern between the outermost sites, leaving both ends solid. */
  groundDash?: number[];
  groundLabel?: OffsetLabel;
  guideWidth?: number;
  levels?: ElevationLevel[];
  wind?: {
    direction: "left" | "right";
    gap?: number;
    headSize?: number;
    strokeWidth?: number;
    /** Start a new arrow at crossings of the horizontal level guides. */
    divide?: boolean;
  };
  fill?: string;
  shade?: boolean;
  strokeWidth?: number;
  dotRadius?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
