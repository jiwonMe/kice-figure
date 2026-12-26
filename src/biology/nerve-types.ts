import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

export type FiberLabel = OffsetLabel;
export type FiberAnchor = number | string | {from: string; to: string; fraction?: number};
export type FiberFeature =
  | {kind: "relay"; at: FiberAnchor; label?: FiberLabel; scale?: number}
  | {kind: "stimulus"; at: FiberAnchor; label?: FiberLabel; length?: number; headSize?: number; caption?: FiberLabel}
  | {kind: "break"; at: FiberAnchor; size?: number; onRuler?: boolean}
  | {
      kind: "box";
      at: FiberAnchor;
      width: number;
      height: number;
      corner?: number;
      dash?: number[];
      strokeWidth?: number;
      label?: FiberLabel;
    };

export interface NerveFiber {
  id: string;
  y: number;
  /** Horizontal coordinate of the cell centre (or start of a plain line) and the terminal fork. */
  start: number;
  end: number;
  plain?: boolean;
  label?: FiberLabel;
  scale?: number;
  variant?: 1 | 2 | 3 | 4;
  hollow?: boolean;
  strokeWidth?: number;
  coreWidth?: number;
  /** Number per axon, between the initial segment and terminal. A relay starts another axon. */
  myelinCount?: number;
  /** Display dimensions, in print units independent of the distance ruler. */
  myelinHeight?: number;
  myelinGap?: number;
  myelinFill?: string;
  /** Optional peripheral Schwann cell nuclei. */
  schwannNuclei?: boolean;
  features?: FiberFeature[];
}
export interface FiberSite {
  id: string;
  at: number;
  /** Omit row ids to span all fibres. */
  from?: string;
  to?: string;
  above?: number;
  below?: number;
  label?: FiberLabel;
  /** Text “auto” follows the numeric position. Other text is printed literally. */
  value?: FiberLabel;
  hidden?: boolean;
}
export interface FiberDistance {
  row: string;
  from: string;
  to: string;
  offset: number;
  headSize?: number;
  label?: FiberLabel;
}
export interface NerveDiagramMark extends DiagramPoint {
  type: "nerveDiagram";
  name?: string;
  /** Horizontal print units per distance unit. Row offsets and symbol sizes are print units. */
  unit: number;
  fibers: NerveFiber[];
  sites: FiberSite[];
  distances?: FiberDistance[];
  ruler?: {y: number; ticks?: number[]; height?: number; label?: FiberLabel; strokeWidth?: number};
  scale?: number;
  lineWidth?: number;
  dash?: number[];
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
