import type {GroupMark} from "vega";
import type {FigureScope, FractionMark, PlotBounds} from "../types.js";
import {plotValueRef} from "../charts/plot.js";

const value = <T>(v: T) => ({value: v});

export function fractionSpacing(mark: FractionMark) {
  const {fontSize = 16, denominatorSize = fontSize, gap = fontSize * 0.16,
    denominatorGap = gap, padding = 1, strokeWidth = 1} = mark;
  // Vega's alphabetic text bounds extend round(0.8 * size) above the baseline.
  const numeratorBaseline = -(gap + fontSize - Math.round(0.8 * fontSize));
  const denominatorBaseline = denominatorGap + Math.round(0.8 * denominatorSize);
  return {fontSize, denominatorSize, gap, denominatorGap, padding, strokeWidth, numeratorBaseline, denominatorBaseline};
}

/** Lay out both operands in one Vega grid column, then span its measured bounds. */
export function compileFraction(mark: FractionMark, allocate: (purpose: string) => string, plot: Required<PlotBounds>): GroupMark {
  const {font, fill} = mark;
  const {fontSize, denominatorSize, padding, strokeWidth, numeratorBaseline, denominatorBaseline} = fractionSpacing(mark);
  const centered = mark.align === "center";
  const row = allocate("fractionRow");
  const column = allocate("fractionColumn");
  const source = mark.from ? {from: {data: row}} : {};
  function operand(text: FractionMark["numerator"], size: number, baseline: number): GroupMark {
    return {type: "group", marks: [{
      type: "text", ...source, encode: {update: {
        text: typeof text === "string" ? value(text) : text,
        y: value(baseline), fontSize: value(size), ...(centered && {align: value("center" as const)}),
        ...(font && {font: value(font)}), ...(fill && {fill: value(fill)})
      }}
    }]};
  }
  const layout: FigureScope["layout"] = {columns: 1, align: {column: "all", row: "each"},
    center: {column: true}, bounds: "full", padding: 0};
  const grid: GroupMark = {
    type: "group", name: column,
    // Centered text already shares an anchor. Left anchoring needs the grid
    // to move the narrower operand into the middle of the wider one.
    ...(!centered && {encode: {update: {x: value(padding)}}, layout}),
    marks: [operand(mark.numerator, fontSize, numeratorBaseline),
      operand(mark.denominator, denominatorSize, denominatorBaseline)]
  };
  return {
    type: "group", ...(mark.name && {name: mark.name}), ...(mark.from && {from: mark.from}),
    encode: {update: {x: plotValueRef(mark.x, plot), y: plotValueRef(mark.y, plot)}},
    // Pass the live tuple through every nested layout group. Referencing a
    // grandparent's datum from an unbound text mark would miss changesets.
    ...(mark.from && {data: [{name: row, source: mark.from.data,
      transform: [{type: "filter", expr: "datum === parent"}]}]}),
    marks: [grid, {
      type: "rule", from: {data: column}, encode: {update: {
        x: centered ? {field: "bounds.x1", offset: -padding} : value(0),
        y: value(0), x2: {field: "bounds.x2", offset: padding},
        stroke: value(fill ?? "black"), strokeWidth: value(strokeWidth)
      }}
    }]
  };
}
