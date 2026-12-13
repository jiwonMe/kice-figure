import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";

/** Positions, including linked lines, share one wavelength scale across rows. */
export interface SpectrumReference {
  id: string;
  at: number;
  label?: OffsetLabel;
  arrow?: boolean;
  dash?: number[];
  strokeWidth?: number;
}
export interface SpectrumLine {
  id: string;
  /** Absolute wavelength or reference ID. */
  at: number | string;
  width?: number;
  label?: OffsetLabel;
  separation?: {
    reference: string;
    /** Vertical displacement of the double arrow from the band centre. */
    dy?: number;
    label?: OffsetLabel;
    headSize?: number;
  };
}
export interface SpectrumRange {
  /** A bracket follows two lines in the same spectrum. */
  from: string;
  to: string;
  height?: number;
  label?: OffsetLabel;
}
export interface SpectrumRow {
  id: string;
  y: number;
  height: number;
  kind?: "absorption" | "emission";
  label?: OffsetLabel;
  lines: SpectrumLine[];
  ranges?: SpectrumRange[];
}
export interface SpectrumMark extends DiagramPoint {
  type: "spectrum";
  name?: string;
  width: number;
  min: number;
  max: number;
  fontSize?: number;
  strokeWidth?: number;
  lineWidth?: number;
  step?: number;
  references?: SpectrumReference[];
  rows: SpectrumRow[];
  ticks?: {at: number; text?: string}[];
  title?: OffsetLabel;
  annotations?: DiagramAnnotation[];
}
