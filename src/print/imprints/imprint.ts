import type {TableStyle} from "../../charts/table-types.js";
import type {ExamCardMark} from "../../diagrams/card-types.js";
import {printOriginal} from "./imprint-store.js";

/** Authored files store only a reference. Paths are local, bundled artwork.
 * Never trust arbitrary SVG or paths supplied by a document or model. */
export interface Imprint {
  source: string;
  part: string;
  disabled?: boolean;
}
/** Nominal press gain for the 180-dpi reference sheets, in page units. */
export const imprintStroke = 0.06;
export interface ImprintRun {
  text: string;
  style: string;
  d: string;
}
export type PrintOriginal = Record<string, Record<string, ImprintRun>>;

export function originalRun(ref: Imprint | undefined, key: string, text: string, style: string) {
  if (!ref || ref.disabled || !text) return;
  const source = printOriginal(ref.source);
  if (!source || !Object.hasOwn(source, ref.part)) return;
  const runs = source[ref.part];
  if (!Object.hasOwn(runs, key)) return;
  const run = runs[key];
  return run.text === text && run.style === style ? run.d : undefined;
}

// A translated object keeps the same local type. A changed font, column
// width or alignment must immediately use live text. Round only layout
// arithmetic noise, for example a repeated sum of fractional column widths.
export const signature = (...values: unknown[]) =>
  JSON.stringify(values, (_, value) => (typeof value === "number" ? Math.round(value * 10000) / 10000 : value));
export function cellStyle(c: Required<TableStyle> & {w: number; h: number; justify?: boolean}, spacing?: number) {
  return signature(
    "table",
    c.w,
    c.h,
    c.font,
    c.fontSize,
    c.lineHeight,
    c.align,
    c.dx,
    c.dy,
    c.padding,
    c.fit,
    !!c.justify,
    spacing ?? 0,
  );
}
export function cardStyle(c: ExamCardMark) {
  return signature(
    "examCard",
    c.width,
    c.height,
    c.font,
    c.fontSize,
    c.leading,
    c.align,
    c.paddingX,
    c.paddingY,
    c.paddingRight,
    c.titleSize,
    c.titleGap,
    c.titleAlign,
    c.titleRule,
    c.wrap,
    c.fitLines,
    c.badge,
    c.badgeX,
    c.badgeY,
    c.badgeRadius,
    c.blankWidth,
  );
}
