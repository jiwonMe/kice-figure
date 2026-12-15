import type {DiagramAnnotation, DiagramPoint} from "../../graphics/diagram-types.js";
import type {OffsetLabel} from "../../graphics/diagram-label.js";

export const routeRows = 16;
export const routeStops = 24;
export interface RouteStop {
  id: string;
  /** Manual horizontal position as a fraction of this row, measured in travel order. */
  at?: number;
  label?: OffsetLabel;
  caption?: OffsetLabel;
  /** The leg arriving at this stop. It stays between the two circles when either is moved. */
  distance?: OffsetLabel;
  radius?: number;
  fill?: string;
  below?: boolean;
}
export interface RouteRow {
  id: string;
  stops: RouteStop[];
  dy?: number;
  reverse?: boolean;
  spacing?: "equal" | "distance";
  stroke?: string;
  fill?: string;
}
/** The optional shared node is separate from the measured stops. If the
 * final stop is unlabelled it is just the bend into the shared node. */
export interface RouteHub {
  label: OffsetLabel;
  /** Horizontal distance from the end of the measured strip to the hub centre. */
  reach?: number;
  /** Shift from the middle of the outermost rows, in print units. */
  dy?: number;
  radius?: number;
  gap?: number;
  fill?: string;
  squareStops?: boolean;
  lineWidth?: number;
  headWidth?: number;
  headLength?: number;
}
/** Compare a sequence of stops. The endpoints, distance strings and all
 * intermediate points are editable independently, in a single document layer. */
export interface RouteStripMark extends DiagramPoint {
  type: "routeStrip";
  name?: string;
  width: number;
  rows: RouteRow[];
  hub?: RouteHub;
  /** A plain, undirected measurement line. Hub branches keep their arrows. */
  line?: {
    strokeWidth?: number;
    dash?: number[];
    frame?: {paddingX?: number; paddingY?: number; strokeWidth?: number; fill?: string};
  };
  rowGap?: number;
  height?: number;
  headLength?: number;
  headWidth?: number;
  endRadius?: number;
  stopRadius?: number;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
