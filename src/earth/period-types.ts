import type {DiagramAnnotation, DiagramPoint} from "../graphics/diagram-types.js";
import type {OffsetLabel} from "../graphics/diagram-label.js";
import type {InkPattern} from "../graphics/diagram-pattern.js";

export interface PeriodStyle {
  fill?: string;
  pattern?: InkPattern;
}
export interface Period extends PeriodStyle {
  /** Absolute coordinate of the boundary. The final period always ends at max. */
  end?: number;
  label?: OffsetLabel;
  /** Stack one character per line while preserving the editable word. */
  upright?: boolean;
  /** Relative anchor across the thickness of the row, useful for external labels. */
  labelAcross?: number;
}
export interface PeriodRow {
  thickness: number;
  title?: OffsetLabel;
  /** Number of adjoining rows covered by this title. */
  titleSpan?: number;
  titleFill?: string;
  dimensions?: boolean;
  headSize?: number;
  periods: Period[];
}
export interface PeriodTick {
  at: number;
  length?: number;
  label?: OffsetLabel;
}
/** Rows use the same time or depth scale. The origin is the start of the
 * first row. The optional row headings extend outwards from this point. */
export interface PeriodChartMark extends DiagramPoint {
  type: "periodChart";
  name?: string;
  vertical?: boolean;
  length: number;
  min?: number;
  max: number;
  heading?: number;
  rows: PeriodRow[];
  ticks?: PeriodTick[];
  title?: OffsetLabel;
  key?: PeriodStyle & DiagramPoint & {width: number; height: number; label?: OffsetLabel};
  fontSize?: number;
  strokeWidth?: number;
  annotations?: DiagramAnnotation[];
}
