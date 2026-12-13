import type {CardStyle} from "../diagrams/card-types.js";
import type {MapClasses, MapRegion} from "./map-regions.js";

export const worldProjections = [
  "miller",
  "equirectangular",
  "conic",
  "mercator",
  "azimuthal",
  "orthographic",
  "equalEarth",
] as const;
export type WorldProjection = (typeof worldProjections)[number];
export interface MapLineStyle {
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
}
export const borderModes = ["each", "outline", "hideWithin"] as const;
export interface BorderScope {
  mode: (typeof borderModes)[number];
  ids: string[];
}
export interface MapRoute extends MapLineStyle {
  from: number;
  to: number;
  /** Geodesic by default. Straight and quadratic curves are drawn on the projected sheet. */
  mode?: "greatCircle" | "straight" | "curve";
  /** Signed displacement of the curve midpoint normal to the chord, in paper units. */
  bend?: number;
  arrow?: "start" | "end" | "both";
  headSize?: number;
}
export interface MapGrid extends MapLineStyle {
  /** Intervals in degrees. Zero hides the respective family. */
  longitude?: number;
  latitude?: number;
  labels?: boolean;
  fontSize?: number;
}
export interface MapWater extends MapLineStyle {
  /** Natural Earth cartographic importance; lower ranks are more prominent. */
  rank?: number;
  /** Explicit named features replace the rank filter. */
  names?: string[];
  fill?: string;
}
export const mapGlyphs = ["dot", "ring", "square", "triangle", "diamond", "star", "none"] as const;
export const areaEdges = ["dashed", "solid", "soft", "none"] as const;
export interface MapPin {
  lon: number;
  lat: number;
  label: string;
  card?: CardStyle;
  dx?: number;
  dy?: number;
  leader?: boolean;
  leaderWidth?: number;
  /** When set, trim the callout to the measured caption and this paper gap. */
  leaderGap?: number;
  labelFill?: string;
  haloWidth?: number;
  fontSize?: number;
  labelAngle?: number;
  symbol?: (typeof mapGlyphs)[number];
  radius?: number;
  fill?: string;
  strokeWidth?: number;
  /** An oriented region in paper units, anchored at the same geographic location. */
  area?: {rx: number; ry: number; angle?: number; edge?: (typeof areaEdges)[number]; underlay?: boolean};
}
export const divisionSchemes = ["language", "nations", "regions", "divisions"] as const;
/** One country's first-order administrative units, each grounded in a shared arc atlas. */
export interface MapDivisions extends MapLineStyle {
  country: string;
  /** Optional named classification for this country. Omit for the native administrative level. */
  scheme?: (typeof divisionSchemes)[number];
  regions?: MapRegion[];
  /** Merge adjacent fills or omit interior boundaries. */
  boundaries?: "all" | "contrast" | "none";
  isolate?: boolean;
}
export interface WorldMapMark {
  type: "worldMap";
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  projection?: WorldProjection;
  /** Pacific-centred cylindrical maps can split the ocean between Greenland and Iceland. */
  seam?: "atlantic";
  /** Coefficient of the Miller cylindrical formula. Defaults to 0.8. */
  millerFactor?: number;
  /** Spherical centre and camera offset for azimuthal views. */
  centerLatitude?: number;
  offsetX?: number;
  clipAngle?: number;
  grid?: MapGrid;
  rivers?: MapWater;
  lakes?: MapWater;
  frame?: boolean;
  /** Projected line simplification tolerance in paper units. */
  detail?: number;
  islandMinArea?: number;
  parallel?: number;
  routes?: MapRoute[];
  centralMeridian: number;
  /** Local y of the equator; scale is pixels per degree of longitude. */
  equator: number;
  scale: number;
  stretchY?: number;
  waterFill?: string;
  landFill?: string;
  stroke?: string;
  strokeWidth?: number;
  borders?: boolean;
  /** Draw lake fills above border lines, leaving the shoreline readable. */
  hideLakeBorders?: boolean;
  /** Fill highlighted countries without an extra solid outline. The normal border style still applies. */
  fillOnly?: boolean;
  /** A country subset for regional plates. Additional countries remain in the file. */
  include?: string[];
  /** A subset of the atlas' present-day borders. Does not infer historical boundaries. */
  borderScope?: BorderScope;
  /** No dash uses the atlas style, [] is a solid line. */
  borderStyle?: MapLineStyle;
  equatorLabel?: boolean;
  fontSize?: number;
  countries?: MapRegion[];
  divisions?: MapDivisions;
  classes?: MapClasses;
  pins?: MapPin[];
}
