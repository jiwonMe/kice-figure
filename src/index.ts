import {parse, View, type Spec} from "vega";
import {applyTypography, renderPrintView, withTypographyMeasurement} from "./print/typography.js";

export {assertFigureSchema} from "./validate.js";
export {compileFigure, compileFigureAsync} from "./compile.js";
export type * from "./types.js";
export type {Spec as VegaSpec} from "vega";

export type SVGRenderOptions =
  | {portable?: false; fonts?: never}
  | {portable: true; fonts?: readonly string[]};

export async function renderSVG(vegaSpec: Spec, options: SVGRenderOptions = {}): Promise<string> {
  const view = new View(parse(vegaSpec), {renderer: "none"});
  try {
    const svg = await withTypographyMeasurement(vegaSpec, () => renderPrintView(view, vegaSpec));
    const editable = applyTypography(svg, vegaSpec);
    if (!options.portable) return editable;
    const {portableSVG} = await import("./print/portable-svg.js");
    return portableSVG(editable, options.fonts);
  } finally {
    view.finalize();
  }
}
