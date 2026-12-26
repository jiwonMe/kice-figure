import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export interface ChromosomeBand {
  /** Relative distance from a centromere to the end of the arm. */
  at: number;
  width?: number;
  fill?: string;
  label?: OffsetLabel;
}
export interface ChromosomeArm extends DiagramPoint {
  /** Centre of the rounded tip, relative to the centromere, before rotation. */
  bend?: number;
  width?: number;
  band?: ChromosomeBand;
}
export interface ChromosomeLocus {
  /** −1 is the top, 0 the centromere and +1 the bottom of the pair. */
  at: number;
  /** Paint the arm between the locus and its telomere, e.g. after crossing over. */
  tipFill?: string;
  left?: OffsetLabel;
  right?: OffsetLabel;
  width?: number;
}
export type Chromosome = DiagramPoint & {
  id: string;
  width: number;
  angle?: number;
  fill?: string;
  strokeWidth?: number;
  centerRadius?: number;
  centerFill?: string;
  label?: OffsetLabel;
  fibers?: "left" | "right" | "both";
  /** Optional tangent vectors, relative to the pole and centromere respectively. */
  strands?: Partial<Record<"left" | "right", {out?: DiagramPoint; in?: DiagramPoint}>>;
} & (
    | {kind: "arms"; arms: ChromosomeArm[]; neck?: number}
    | {
        kind: "pair";
        upper: number;
        lower: number;
        /** Separation of the two chromatids. Zero draws one unreplicated rod. */
        separation: number;
        loci?: ChromosomeLocus[];
      }
  );
export interface SpindlePole extends DiagramPoint {
  size?: number;
  style?: "centrioles" | "rays" | "none";
}
export interface ChromosomeSetMark extends DiagramPoint {
  type: "chromosomeSet";
  name?: string;
  cell?: {rx: number; tension?: number; ry?: number; angle?: number; fill?: string; strokeWidth?: number};
  chromosomes: Chromosome[];
  spindle?: {left: SpindlePole; right: SpindlePole; curvature?: number; strokeWidth?: number; stroke?: string};
  label?: OffsetLabel;
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
