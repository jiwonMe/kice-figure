import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";
import type {CardStyle} from "../../diagrams/card-types.js";
import type {MapScaleBar} from "../../maps/map-scale.js";

interface Plate extends DiagramPoint {
  name?: string;
  width: number;
  height: number;
  /** Paper units per km, including the scale bar. */
  kmScale: number;
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
export interface DistanceArc {
  /** Signed sagitta of the quadratic dimension line, in paper units. */
  bend?: number;
  label?: OffsetLabel;
}
export interface SeismicStation extends DiagramPoint {
  id: string;
  label?: OffsetLabel;
  /** Radius of the distance circle in km. Omit to use a station without a circle. */
  distance?: number;
  /** CCW from east, in degrees. */
  bearing?: number;
  ringLabel?: OffsetLabel;
  measure?: DistanceArc;
  card?: CardStyle & {dx: number; dy: number; text: string; fontSize?: number};
}
export interface SeismicConstruction {
  /** Two stations construct the two circle intersections. Three construct the radical centre. */
  stations: string[];
  side?: 1 | -1;
  chord?: boolean;
  baseline?: boolean;
  rays?: boolean;
  label?: OffsetLabel;
  foot?: OffsetLabel;
  lineWidth?: number;
  dash?: number[];
}
export interface SeismicMapMark extends Plate {
  type: "seismicMap";
  stations: SeismicStation[];
  construction?: SeismicConstruction;
  candidates?: {
    station: string;
    /** Distance to each of the two opposite candidates in km. */
    distance: number;
    bearing?: number;
    labels?: OffsetLabel[];
    notes?: OffsetLabel[];
    radius?: number;
  };
  north?: DiagramPoint & {height: number};
  scaleBar?: MapScaleBar;
  frameWidth?: number;
  dotRadius?: number;
}
export interface SeismicSectionMark extends Plate {
  type: "seismicSection";
  /** Origin is the top left of the band, on the ground line. */
  stationX: number;
  distance: number;
  /** Dip of the ray from horizontal (degrees). */
  angle: number;
  direction?: "left" | "right";
  angleRadius?: number;
  measure?: DistanceArc;
  depthOffset?: number;
  angleLabel?: OffsetLabel;
  stationLabel?: OffsetLabel;
  sourceLabel?: OffsetLabel;
  groundLabel?: OffsetLabel;
  depthLabel?: OffsetLabel;
  houseSize?: number;
  sourceSize?: number;
  fill?: string;
}
export const stationLimit = 24;
