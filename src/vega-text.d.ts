import type {SceneText} from "vega";

// vega-scenegraph exports this process-wide hook through Vega 6.4. Its
// measurement functions also accept partial text items during guide layout.
declare module "vega-typings" {
  interface TextMeasurementItem extends Partial<Pick<SceneText,
    "font" | "fontSize" | "fontStyle" | "fontWeight" | "lineBreak" | "limit">> {
    text?: string | string[] | number;
  }

  type TextWidth = (item: TextMeasurementItem, line: string) => number;

  export const textMetrics: {
    width: TextWidth;
    measureWidth: TextWidth;
    estimateWidth: TextWidth;
  };
}
