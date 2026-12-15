import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {NaturalSymbolsMark} from "../earth/natural-types.js";
import type {ParticleSceneMark} from "../chemistry/particle-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export type GlassKind = "cylinder" | "beaker" | "dish" | "tube" | "bulb" | "cone" | "calorimeter";
export interface CalorimeterKit {
  probe?: boolean;
  stirrer?: boolean;
  /** Offsets from the cup axis in fractions of its inner radius. */
  probeOffset?: number;
  stirrerOffset?: number;
  /** Depths below and lengths above the lid as fractions of vessel height. */
  probeDepth?: number;
  stirrerDepth?: number;
  probeLift?: number;
  stirrerLift?: number;
  /** Relative height of the thermometer column, independent of immersion. */
  column?: number;
  probeLabel?: OffsetLabel;
  stirrerLabel?: OffsetLabel;
  cupLabel?: OffsetLabel;
}
export interface GlassBed {
  /** Height measured from the bottom, on the same scale as the liquid. */
  level: number;
  texture?: "grains" | "pores" | "sand" | "solid";
  size?: number;
  seed?: number;
  fill?: string;
  surfaceFill?: string;
  label?: OffsetLabel;
}
export interface GlassAddition {
  /** Distance above the rim. */
  lift: number;
  width: number;
  fill?: string;
  label?: OffsetLabel;
}
export interface GlassBurette {
  /** Height from the valve to the open end and the valve's distance above the receiving rim. */
  height: number;
  lift: number;
  width: number;
  offset?: number;
  tip?: number;
  valveWidth?: number;
  level?: number;
  divisions?: number;
  side?: "left" | "right";
  drops?: number;
  closed?: boolean;
  fill?: string;
  label?: OffsetLabel;
  valveLabel?: OffsetLabel;
  solution?: OffsetLabel;
  /** Holder position as a fraction of the graduated barrel. */
  stand?: {
    offset: number;
    at?: number;
    diameter?: number;
    baseWidth?: number;
    baseDepth?: number;
    baseOffset?: number;
    baseGap?: number;
  };
}
export interface GlassContainer extends DiagramPoint {
  id: string;
  /** x,y refer to the centre of the opening. */
  kind: GlassKind;
  width: number;
  /** Cylindrical height between the rim and the base ellipses. A bulb is spherical. */
  height: number;
  /** Projected minor radius of the rim. */
  depth?: number;
  wall?: number;
  strokeWidth?: number;
  spout?: "left" | "right" | "none";
  /** Visible portion of the neck, from the rim to the shoulders. */
  neck?: number;
  neckWidth?: number;
  stopper?: "glass" | "rubber" | "open";
  level?: number;
  fill?: string;
  baseFill?: string;
  shade?: "light" | "dark" | "none";
  bed?: GlassBed;
  /** Coordinates of editable specimens follow the chosen part of the glass. */
  contents?: {anchor: "center" | "bed" | "surface" | "base"; mark: NaturalSymbolsMark | ParticleSceneMark};
  addition?: GlassAddition;
  burette?: GlassBurette;
  thermal?: CalorimeterKit;
  measure?: {
    part: "liquid" | "bed";
    offset: number;
    label?: OffsetLabel;
    extension?: number;
    headSize?: number;
    strokeWidth?: number;
  };
  gas?: OffsetLabel;
  liquid?: OffsetLabel;
  caption?: OffsetLabel;
}
export interface GlassBridge {
  from: string;
  to: string;
  /** Fraction of the shared vertical span above the higher bottom. */
  at?: number;
  /** Position of a tap along the connecting pipe. */
  tap?: number;
  bore?: number;
  closed?: boolean;
  label?: OffsetLabel;
  difference?: OffsetLabel;
  /** Horizontal offset of the dimension line from the tap. */
  differenceOffset?: number;
}
export interface GlasswareMark extends DiagramPoint {
  type: "glassware";
  name?: string;
  vessels: GlassContainer[];
  bridges?: GlassBridge[];
  strokeWidth?: number;
  fontSize?: number;
  annotations?: DiagramAnnotation[];
}
