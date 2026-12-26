import { t } from "../i18n/index.js";
import svgpath from "svgpath";
import type {MathDiagramMark, MathScene, VectorShape} from "./types.js";
import {quote} from "./source.js";
import {mathScene} from "./math-runtime.js";

/** Explicit inline math shares the print renderer and the formula cache with
 * full construction sheets. Other table and card text stays local. */
export function isInlineFormula(v: unknown): v is `$${string}$` {
  return typeof v === "string" && /^\$[^$\r\n]+\$$/.test(v) && v.slice(1, -1).trim().length > 0;
}
export function formulaMark(raw: string): MathDiagramMark {
  return {
    type: "mathDiagram",
    x: 0,
    y: 0,
    width: 1000,
    dsl:
      '@version: "1.1.0"\n@printWidthMm: 100\n@frame: x=-5, y=-1, width=10, height=2\n---annotations---\nformula: Text(x=0, y=0, text=' +
      quote(raw) +
      ", isLatex=true, fontSize=16)\n",
  };
}
export type FormulaBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  angle?: number;
  align?: "left" | "right" | "center";
  color?: string;
};
export type FormulaLoader = (raw: string) => MathScene;
export function formulaInk(value: string, box: FormulaBox, load?: FormulaLoader): VectorShape[] {
  const scene = load?.(value) ?? mathScene(formulaMark(value));
  const ink = scene.singleLabel;
  if (!ink || !scene.items.length) throw new Error(t('조판할 수식을 확인하세요.'));
  // Single-label frames have a fixed print scale. The two engines supply
  // distinct em metrics. Shrink uniformly to keep tall fractions in the cell.
  const scale = Math.min(
    box.fontSize / (scene.renderer === "upmath" ? 37.65 : 41.04),
    box.width / ink.width,
    box.height / ink.height,
  );
  if (!(scale > 0)) return [];
  const x = box.x + ((box.align === "left" ? -1 : box.align === "right" ? 1 : 0) * (box.width - ink.width * scale)) / 2;
  const cx = ink.x + ink.width / 2,
    cy = ink.y + ink.height / 2;
  return scene.items.map((q) => {
    if (q.kind === "text")
      return {
        ...q,
        x: x + (q.x - cx) * scale,
        y: box.y + (q.y - cy) * scale,
        size: q.size * scale,
        fill: box.color ?? q.fill,
      };
    return {
      ...q,
      d: svgpath(q.d)
        .translate(-cx, -cy)
        .scale(scale)
        .rotate(box.angle ?? 0)
        .translate(x, box.y)
        .round(4)
        .toString(),
      sw: q.sw * scale,
      ...(q.stroke && box.color ? {stroke: box.color} : {}),
      ...(q.fill && box.color ? {fill: box.color} : {}),
    };
  });
}
