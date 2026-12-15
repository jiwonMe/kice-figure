import type {MapCaptionStyle} from "./caption-style.js";
import type {RouteStroke} from "../graphics/route-stroke.js";
import type {CardStyle} from "../diagrams/card-types.js";
import type {MapClasses, MapRegion} from "./map-regions.js";

/** Names of polygons without a numeric country key in the bundled atlas.
 * Grouping them for an exercise is a per-map drawing choice. */
export const atlasAreas = {
  Dhekelia: "데켈리아",
  Somaliland: "소말릴란드",
  Kosovo: "코소보",
  "USNB Guantanamo Bay": "관타나모만 일대",
  "N. Cyprus": "키프로스 북부",
  "Cyprus U.N. Buffer Zone": "키프로스 완충 지대",
  "Siachen Glacier": "시아첸 빙하",
  Baikonur: "바이코누르",
  Akrotiri: "아크로티리",
  "Indian Ocean Ter.": "인도양 제도",
  "Coral Sea Is.": "산호해 제도",
  "Spratly Is.": "스프래틀리 군도",
  "Clipperton I.": "클리퍼턴섬",
  "Bajo Nuevo Bank": "바호누에보 뱅크",
  "Serranilla Bank": "세라니야 뱅크",
  "Scarborough Reef": "스카버러 암초",
} as const;
export type AtlasArea = keyof typeof atlasAreas;
export type AtlasJoin = {id: string; area: AtlasArea};

export const worldProjections = [
  "miller",
  "equirectangular",
  "conic",
  "mercator",
  "azimuthal",
  "orthographic",
  "equalEarth",
  "naturalEarth",
] as const;
export type WorldProjection = (typeof worldProjections)[number];
export interface MapLineStyle {
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
}
export interface MapBoundaryStyle extends MapLineStyle {
  opacity?: number;
  dashOffset?: number;
  cap?: "butt" | "round" | "square";
  join?: "round" | "bevel" | "miter";
  /** Additional width on each side. Use solid to clear the gaps of dashes. */
  casing?: {stroke: string; width: number; solid?: boolean};
}
export interface BorderOverride extends MapBoundaryStyle {
  /** Unordered country codes on the world layer, or two adjacent unit IDs in divisions. */
  ids: [string, string];
  hidden?: boolean;
}
export const borderModes = ["each", "outline", "hideWithin", "between"] as const;
export interface BorderScope {
  mode: (typeof borderModes)[number];
  ids: string[];
}
export const maxWaypoints = 500;
export type RouteWaypoint = {
  lon: number;
  lat: number;
  /** Hold a corner even on a smooth route. */
  corner?: boolean;
};
/** A closed thematic area. Vertices live in degrees, independently of pins
 * and administrative boundaries. The first vertex is not repeated. */
export interface MapZone extends MapLineStyle {
  name?: string;
  vertices: RouteWaypoint[];
  mode?: "curve" | "straight";
  /** Fill only visible land by default. A plain coordinate sheet has no land mask. */
  clip?: "land" | "none";
  /** Distance on paper over which a soft wash fades outward. */
  feather?: number;
  /** Ink density of the colour and its fade. Pattern and outline stay legible. */
  fillOpacity?: number;
  fill?: string;
  pattern?: import("../graphics/diagram-pattern.js").InkPattern;
}
export interface MapRoute extends MapBoundaryStyle, RouteStroke {
  /** A geographic frontier. Land mode clips the line and casing to the actual shoreline. */
  boundary?: "land" | "free";
  /** A route's own vertices in degrees. The endpoints remain pins. */
  via?: RouteWaypoint[];
  from: number;
  to: number;
  /** Geodesic by default. Straight and quadratic curves are drawn on the projected sheet. */
  mode?: "greatCircle" | "straight" | "curve";
  /** Signed displacement normal to the chord, for curves with no via points. */
  bend?: number;
  arrow?: "start" | "end" | "both";
  headSize?: number;
}
/** One named parallel or meridian, attached to a geographic coordinate. */
export interface Graticule extends MapLineStyle {
  axis: "lat" | "lon";
  degrees: number;
  mode?: "line" | "ticks" | "both";
  /** Parallel: west to east longitudes, possibly crossing 180°.
   * Meridian: latitudes of the two endpoints. */
  range?: [number, number];
  /** Follow the projected tangent, or rotate the caption clockwise in degrees. */
  labelAngle?: number | "auto";
  /** Start is left for a parallel, top for a meridian. */
  edge?: "start" | "end";
  twin?: boolean;
  tickLength?: number;
  /** Empty hides the label. Omitted follows the coordinate. */
  label?: string;
  fontSize?: number;
  haloWidth?: number;
  outside?: boolean;
  /** Fraction of the longest visible segment, measured from the left or top. */
  along?: number;
  dx?: number;
  dy?: number;
}
/** A printable latitude/longitude plane. The geographic view is kept intact so an author can check locations. */
export interface CoordinateGrid extends MapLineStyle {
  hidden?: boolean;
  latitude?: number;
  longitude?: number;
  fontSize?: number;
  labels?: boolean;
  fill?: string;
  zoom?: number;
  centerLon?: number;
  centerLat?: number;
  /** User-adjusted labels and ticks. */
  lines?: Graticule[];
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
export const mapGlyphs = ["dot", "ring", "capital", "square", "triangle", "diamond", "star", "none"] as const;
export const areaEdges = ["dashed", "solid", "soft", "none"] as const;
export type CoordinateAxis = "lon" | "lat";
export interface CoordinateLabel {
  axis: CoordinateAxis | "both";
  format?: "dms" | "dm" | "decimal";
  /** Decimal places in the last field, e.g. seconds or decimal degrees. */
  digits?: number;
  fontSize?: number;
}
export interface PinReadout {
  above?: boolean;
  /** Omit to follow the numeric observation. A printed override does not change the source value. */
  text?: string;
  fontSize?: number;
  /** Minimum size on paper. Expands to fit the displayed value. */
  width?: number;
  height?: number;
  /** Offset from the default position immediately below the site label. */
  dx?: number;
  dy?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}
/** A short, independently movable name kept beside a point, even when
 * its main label is used by a longer note outside the map. */
export interface MapPlaceLabel extends MapCaptionStyle {
  text: string;
  dx?: number;
  dy?: number;
  fontSize?: number;
  labelFill?: string;
  haloWidth?: number;
  labelAngle?: number;
}
export interface MapPin extends MapCaptionStyle {
  placeLabel?: MapPlaceLabel;
  /** Stable endpoint of a section within this group. Independent of the printed label and array position. */
  anchorId?: string;
  /** Created for a route. Clean up only when unmarked and no route still uses it. */
  routeAnchor?: boolean;
  windRose?: import("./wind/model.js").WindRose;
  pie?: import("./pin-pie.js").PinPie;
  readout?: PinReadout;
  /** Magnitude used by a map's area or interval symbols. */
  value?: number;
  /** One-based band for sources that only provide an interval. */
  band?: number;
  lon: number;
  lat: number;
  label: string;
  card?: CardStyle & {coordinates?: CoordinateLabel};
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
  /** Central disc as a fraction of the outer radius of a capital glyph. */
  coreRatio?: number;
  radius?: number;
  fill?: string;
  strokeWidth?: number;
  /** An oriented region in paper units, anchored at the same geographic location. */
  area?: {rx: number; ry: number; angle?: number; edge?: (typeof areaEdges)[number]; underlay?: boolean};
}
export const divisionSchemes = ["language", "nations", "regions", "divisions"] as const;
/** One country's first-order administrative units, each grounded in a shared arc atlas. */
export interface MapDivisions extends MapBoundaryStyle {
  /** ISO numeric country or "world" for a shared first-order administration layer. */
  country: string;
  /** Restrict a world layer to these countries. Other assignments remain stored. */
  countries?: string[];
  /** Optional named classification for this country. Omit for the native administrative level. */
  scheme?: (typeof divisionSchemes)[number];
  regions?: MapRegion[];
  /** Merge adjacent fills or omit interior boundaries. */
  boundaries?: "all" | "contrast" | "none";
  /** Local strokes replace the shared base line, even for identically shaded neighbours. */
  borderOverrides?: BorderOverride[];
  borderOverridesOnly?: boolean;
  isolate?: boolean;
}
/** Local position of the left tick. Omit km to choose a round distance at this latitude. */
export interface WorldScaleBar {
  x: number;
  y: number;
  km?: number;
  fontSize?: number;
  strokeWidth?: number;
  compact?: boolean;
  /** Opaque white key with a thin outline. */
  framed?: boolean;
}
/** A projected crop of the parent map. Coordinates belong to the map,
 * while the inset's dimensions and position belong to the printed page. */
export interface MapEnlargement {
  x: number;
  y: number;
  width: number;
  height: number;
  lon: number;
  lat: number;
  zoom: number;
  links?: "dash" | "line" | "none";
  labels?: "detail" | "both" | "overview";
  /** Rounded frame and optional white clearance, in print units. */
  cornerRadius?: number;
  margin?: number;
  /** Mark a very small source by a filled dot instead of a box. */
  sourceDot?: number;
  linkWidth?: number;
  sourceFrame?: boolean;
  scaleBar?: WorldScaleBar;
  overviewPins?: boolean;
  overviewRadius?: number;
  strokeWidth?: number;
  dash?: number[];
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
  graticules?: Graticule[];
  coordinateGrid?: CoordinateGrid;
  enlargements?: MapEnlargement[];
  scaleBar?: WorldScaleBar;
  rivers?: MapWater;
  lakes?: MapWater;
  frame?: boolean;
  /** An explicit rectangular frame is inset to print its entire stroke. */
  frameStyle?: MapBoundaryStyle;
  /** Projected line simplification tolerance in paper units. */
  detail?: number;
  islandMinArea?: number;
  parallel?: number;
  routes?: MapRoute[];
  zones?: MapZone[];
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
  /** Hide individual background countries, retaining all other geographic units. */
  exclude?: string[];
  /** Display a separate atlas area with a chosen country on this map only. */
  joins?: AtlasJoin[];
  /** A subset of the atlas' present-day borders. Does not infer historical boundaries. */
  borderScope?: BorderScope;
  /** No dash uses the atlas style, [] is a solid line. */
  borderStyle?: MapBoundaryStyle;
  coastStyle?: MapBoundaryStyle;
  borderOverrides?: BorderOverride[];
  borderOverridesOnly?: boolean;
  equatorLabel?: boolean;
  equatorSide?: "left" | "right";
  fontSize?: number;
  countries?: MapRegion[];
  divisions?: MapDivisions;
  classes?: MapClasses;
  categories?: import("./categories/model.js").MapCategories;
  pinScale?: import("./pin-scale.js").PinScale;
  windStyle?: import("./wind/model.js").WindStyle;
  pieStyle?: import("./pin-pie.js").PieStyle;
  pins?: MapPin[];
}
