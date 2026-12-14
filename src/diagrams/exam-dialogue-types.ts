import type {DiagramPoint, DiagramAnnotation} from "../graphics/diagram-types.js";
import type {CardStyle} from "./card-types.js";

export type DialogueTurn = {speaker?: string; text: string};
export type FigureSlot = {side?: "left" | "right"; width: number; height: number; gap?: number};
/** Text flows beside the reserved upper corner and continues below it.
 * The picture remains an independent editable sibling in the same group. */
export interface ExamDialogueMark extends DiagramPoint {
  type: "examDialogue";
  name?: string;
  width: number;
  height?: number;
  paddingX?: number;
  paddingY?: number;
  fontSize?: number;
  font?: CardStyle["font"];
  leading?: number;
  turnGap?: number;
  indent?: number;
  /** Offset only the first line of a paragraph with no speaker. */
  firstIndent?: number;
  blankWidth?: number;
  blankGap?: number;
  wrap?: boolean;
  align?: "left" | "justify";
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  labelFill?: string;
  frame?: boolean;
  separator?: "colon" | "none";
  slot?: FigureSlot;
  turns: DialogueTurn[];
  annotations?: DiagramAnnotation[];
}
