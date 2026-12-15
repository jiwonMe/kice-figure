import type {Imprint} from "../print/imprints/imprint.js";

export interface TableStyle {
  fit?: boolean;
  fontSize?: number;
  font?: string;
  lineHeight?: number;
  fill?: string;
  align?: "left" | "center" | "right";
  padding?: number;
  dx?: number;
  dy?: number;
}

export type TableDiagonal = {
  top: string | number;
  bottom: string | number;
  /** Down from top left, or up from bottom left. */
  direction?: "down" | "up";
  /** Fraction of the cell width occupied by each oblique end of a folded divider. */
  bend?: number;
  strokeWidth?: number;
  insetY?: number;
  /** Shrink both labels together so they stay clear of the divider. */
  fit?: boolean;
};

export type BorderSide = "top" | "right" | "bottom" | "left";
export interface TableBorder {
  style?: "solid" | "dashed" | "dotted" | "double" | "none";
  width?: number;
  color?: string;
}
export type TableBorders = Partial<Record<BorderSide, TableBorder>>;

export type TableCell =
  | string
  | number
  | (TableStyle & {
      /** An explicit edge is shared by the cells on both sides. */
      borders?: TableBorders;
      rowSpan?: number;
      colSpan?: number;
    } & (
        | {
            text: string | number;
            justify?: boolean;
            /** Preferred width of [[...]] answer boxes within this cell. */
            blankWidth?: number;
            answerLine?: true | {inset?: number; dy?: number; strokeWidth?: number};
          }
        | {diagonal: TableDiagonal}
        | {fraction: [string | number, string | number]}
      ));
export type TableRow = TableStyle & {height?: number; cells: TableCell[]};
type Column = TableStyle & {width: number};
type TableCaption = {text: string; align?: "left" | "center" | "right"; fontSize?: number; font?: string; gap?: number};

/** A printed option number is a margin decoration. It follows the row
 * position and never occupies a data column or a clipboard field. */
export interface TableChoices {
  header?: boolean;
  numbering?: "circled" | "parentheses" | "number" | "latin";
  numberSize?: number;
  numberGap?: number;
  underlineWidth?: number;
  underlineOffset?: number;
}
/** A pairwise table stores one entry per unordered pair and a label on
 * the diagonal. Rows are written in visual order, with 1, 2, ... n cells. */
export type TablePairs = {
  side?: "left" | "right";
  gapX?: number;
  gapY?: number;
  labelFill?: string;
};

/** Remove the lower corner of a fixed table, starting at a cell address.
 * Each additional step extends the missing region from a second cell. */
export type TableTear = {
  start: string;
  steps?: string[];
  side?: "left" | "right";
  inset?: number;
  dx?: number;
  slope?: number;
  roughness?: number;
  shadow?: number;
  seed?: number;
};

interface TableLayout extends TableStyle {
  imprint?: Imprint;
  type: "table";
  name?: string;
  x: number;
  y: number;
  rowHeight?: number;
  choices?: TableChoices;
  pairs?: TablePairs;
  /** Additional horizontal space between digits in fixed, numeric cells. */
  digitSpacing?: number;
  snap?: boolean;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
  caption?: TableCaption;
  tear?: TableTear;
  /** Add a companion rule at an internal boundary, indexed by preceding row/column count. */
  doubleRules?: ({offset?: number} & (
    | {afterRow: number; afterColumn?: never}
    | {afterColumn: number; afterRow?: never}
  ))[];
}

/** Explicit columns, or a fixed overall width divided among the remaining columns. */
export type TableMark = TableLayout &
  (
    | {rows: TableRow[]; columns: (Column & {field?: string})[]; from?: never; width?: never}
    | {from: {data: string}; columns: (Column & {field: string})[]; rows?: TableRow[]; width?: never}
    | {width: number; rows: TableRow[]; columns?: (TableStyle & {width?: number})[]; from?: never}
    | {
        width: number;
        from: {data: string};
        columns: (TableStyle & {width?: number; field: string})[];
        rows?: TableRow[];
      }
  );
