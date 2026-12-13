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
  fill?: string;
}
export interface MapPin {
  lon: number;
  lat: number;
  label: string;
  dx?: number;
  dy?: number;
  leader?: boolean;
  radius?: number;
  fill?: string;
  strokeWidth?: number;
  /** An oriented, dashed ellipse instead of a point, in print units. */
  area?: {rx: number; ry: number; angle?: number};
}
export interface WorldMapMark {
  type: "worldMap";
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  projection?: WorldProjection;
  /** Spherical centre and camera offset for azimuthal views. */
  centerLatitude?: number;
  offsetX?: number;
  clipAngle?: number;
  grid?: MapGrid;
  rivers?: MapWater;
  lakes?: MapWater;
  frame?: boolean;
  parallel?: number;
  routes?: {from: number; to: number; strokeWidth?: number; stroke?: string}[];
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
  equatorLabel?: boolean;
  fontSize?: number;
  countries?: MapRegion[];
  classes?: MapClasses;
  pins?: MapPin[];
}
