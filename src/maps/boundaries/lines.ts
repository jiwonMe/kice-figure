import type {Mark} from "vega";
import type {MapBoundaryStyle, WorldMapMark} from "../world-types.js";

export type BoundaryInk = Required<Omit<MapBoundaryStyle, "casing">> & Pick<MapBoundaryStyle, "casing">;
export type LineLayer = "borders" | "coast" | "divisions" | "frame";
export function boundaryInk(
  style: MapBoundaryStyle | undefined,
  stroke: string,
  strokeWidth: number,
  dash: number[] = [],
): BoundaryInk {
  return {
    stroke: style?.stroke ?? stroke,
    strokeWidth: style?.strokeWidth ?? strokeWidth,
    dash: style?.dash ?? dash,
    dashOffset: style?.dashOffset ?? 0,
    cap: style?.cap ?? "butt",
    join: style?.join ?? "round",
    opacity: style?.opacity ?? 1,
    casing: style?.casing,
  };
}

export function worldInk(m: WorldMapMark, layer: LineLayer, override?: MapBoundaryStyle) {
  const ink = m.stroke ?? "#111111";
  if (layer === "frame") {
    const sphere = m.projection && ["orthographic", "azimuthal", "naturalEarth", "equalEarth"].includes(m.projection);
    return boundaryInk(m.frameStyle, ink, sphere ? (m.strokeWidth ?? 0.65) : 1);
  }
  if (layer === "divisions")
    return boundaryInk(override ? {...m.divisions, ...override} : m.divisions, m.stroke ?? "#1a1a1a", 0.55);
  if (layer === "coast") return boundaryInk(m.coastStyle, ink, m.strokeWidth ?? 0.65);
  return boundaryInk(override ? {...m.borderStyle, ...override} : m.borderStyle, ink, m.strokeWidth ?? 0.65, [2, 1.5]);
}

const val = <T>(value: T) => ({value});
/** Paint the two passes along the same projected centre line. The outer pass
 * can be continuous to give map labels and dashed strokes a pale clearance. */
export function boundaryMarks(d: string, style: BoundaryInk): Mark[] {
  const {stroke, strokeWidth, dash, dashOffset, cap, join, opacity, casing} = style;
  if (!d || !strokeWidth || !opacity) return [];
  const line = (color: string, width: number, continuous = false): Mark => ({
    type: "path",
    encode: {
      update: {
        path: val(d),
        fill: val("transparent"),
        stroke: val(color),
        strokeWidth: val(width),
        strokeJoin: val(join),
        ...(cap !== "butt" && {strokeCap: val(cap)}),
        ...(opacity !== 1 && {strokeOpacity: val(opacity)}),
        ...(!continuous && dash.length
          ? {strokeDash: val(dash), ...(dashOffset !== 0 && {strokeDashOffset: val(dashOffset)})}
          : {}),
      },
    },
  });
  const marks: Mark[] = [];
  if (casing?.width) marks.push(line(casing.stroke, strokeWidth + 2 * casing.width, casing.solid));
  marks.push(line(stroke, strokeWidth));
  return marks;
}

/** The paper clips outside its bounds. Move the centre line half the full
 * stroke inwards so that a one-unit frame really prints one unit wide. */
export function boundaryFrame(m: WorldMapMark, sphere?: string | null) {
  if (m.frame === false || sphere === null) return [];
  const ink = worldInk(m, "frame");
  if (sphere) return boundaryMarks(sphere, ink);
  const inset = Math.min(m.width * 0.5, m.height * 0.5, ink.strokeWidth / 2 + (ink.casing?.width ?? 0));
  return boundaryMarks(`M${inset},${inset}H${m.width - inset}V${m.height - inset}H${inset}Z`, ink);
}

export function scaleBoundary(style: MapBoundaryStyle, px: (n: number) => number) {
  if (style.strokeWidth !== undefined) style.strokeWidth = px(style.strokeWidth);
  if (style.dash) style.dash = style.dash.map(px);
  if (style.dashOffset !== undefined) style.dashOffset = px(style.dashOffset);
  if (style.casing) style.casing = {...style.casing, width: px(style.casing.width)};
}
