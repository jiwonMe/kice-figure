import {parse, View, type Spec} from "vega";
import {applyTypography, renderPrintView, withTypographyMeasurement} from "./typography.js";

export {assertFigureSchema} from "./validate.js";
export {compileFigure} from "./compile.js";
export type * from "./types.js";
export type {Spec as VegaSpec} from "vega";

export async function renderSVG(vegaSpec: Spec): Promise<string> {
  const view = new View(parse(vegaSpec), {renderer: "none"});
  try {
    const svg = await withTypographyMeasurement(vegaSpec, () => renderPrintView(view, vegaSpec));
    return applyTypography(svg, vegaSpec);
  } finally {
    view.finalize();
  }
}
