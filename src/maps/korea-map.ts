import type {GroupMark, Mark} from "vega";
import {koreaLayout, koreaAttribution, allRegions, type KoreaInset, type KoreaView} from "./korea-geography.js";
import {koreaRiverMarks, riverAttribution} from "./korea-water.js";
import {northAttribution} from "./korea-peninsula.js";
import {koreaProjector} from "./pin-coordinates.js";
import {pinLegendMarks} from "./pin-legend.js";
import {scaledPin, validatePinScale} from "./pin-scale.js";
import {pinMarks} from "./map-symbols.js";
import {routeMarks} from "./map-routes.js";
import type {MapPin, MapRoute} from "./world-types.js";
import {MapCards} from "./map-cards.js";
import {MapPatterns} from "./map-patterns.js";
import {mapLegend, regionFill, regionLabel, validateRegions, type MapRegion, type MapClasses} from "./map-regions.js";
export {koreaAttribution, provinces, districts, koreaRegions, koreaPaths, koreaLayout} from "./korea-geography.js";
export type {KoreaInset, KoreaView} from "./korea-geography.js";

export interface KoreaScaleBar {
  x: number;
  y: number;
  km: number;
  fontSize?: number;
  strokeWidth?: number;
}
export interface KoreaMapMark {
  type: "koreaMap";
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  level: "province" | "city" | "district";
  province?: string;
  /** Display several provinces together, preserving the same coordinate system. */
  provinces?: string[];
  /** An optional subset of the selected level, for city or district close-ups. */
  include?: string[];
  /** EPSG:5179 centre and ground distance across the frame. Omit for auto-fit. */
  view?: KoreaView;
  insets?: KoreaInset[];
  /** Enclose the whole map, including the scale and insets. */
  frameWidth?: number;
  /** Hide interior boundaries without losing fills, hit targets or the shoreline. */
  boundaries?: boolean;
  /** On a national map, include the northern coastline and optional regional context. */
  peninsula?: {
    border?: "none" | "solid" | "dashed";
    neighbors?: "none" | "adjacent" | "all";
    fill?: string;
    strokeWidth?: number;
  };
  /** Seven-digit river codes from the national and local waterway atlas. */
  rivers?: {ids: string[]; stroke?: string; fill?: string; strokeWidth?: number; dash?: number[]};
  /** Projected line simplification in page pixels, island area in square km. */
  detail?: number;
  islandMinKm2?: number;
  outline?: {mainland?: boolean; stroke?: string; strokeWidth?: number; dash?: number[]};
  provinceLines?: {stroke?: string; strokeWidth?: number; dash?: number[]};
  scaleBar?: KoreaScaleBar;
  landFill?: string;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  /** Longitude / latitude in degrees. Independent of the administrative level. */
  pinScale?: import("./pin-scale.js").PinScale;
  pins?: MapPin[];
  routes?: MapRoute[];
  regions?: MapRegion[];
  classes?: MapClasses;
}
const val = <const T>(value: T) => ({value});
function scaleMarks({x, y, km, fontSize: s = 15, strokeWidth: sw = 1.15}: KoreaScaleBar, pixelsPerKm: number): Mark[] {
  const x2 = x + km * pixelsPerKm;
  const tick = s * 0.36;
  const text = (x: number, label: string, align: "center" | "left" = "center"): Mark => ({
    type: "text",
    encode: {
      update: {
        x: val(x),
        y: val(y - s * 0.72),
        fontSize: val(s),
        text: val(label),
        align: val(align),
        baseline: val("middle"),
        fill: val("#111111"),
        font: val("kice:math"),
      },
    },
  });
  return [
    {
      type: "path",
      encode: {
        update: {
          path: val("M" + x + "," + (y - tick) + "V" + y + "H" + x2 + "V" + (y - tick)),
          fill: val("transparent"),
          stroke: val("#111111"),
          strokeWidth: val(sw),
        },
      },
    },
    text(x, "0"),
    text(x2, String(km)),
    text(x2 + s * (String(km).length * 0.25 + 0.13), "km", "left"),
  ];
}
export function koreaMap(m: KoreaMapMark): GroupMark {
  validatePinScale(m);
  const rows = validateRegions(
    m.regions ?? [],
    allRegions(m.level).map((r) => r.id),
    m.classes,
  );
  const layout = koreaLayout(m);
  const {paths, scale, division, outline, coast} = layout;
  const marks: Mark[] = [],
    labels: Mark[] = [];
  const patterns = new MapPatterns();
  const cards = new MapCards();
  // A merged base layer prevents pale seams between un-stroked polygons.
  if (coast)
    marks.push({
      type: "path",
      encode: {update: {path: val(coast), fill: val(m.landFill ?? "#ffffff"), strokeWidth: val(0)}},
    });
  const pen = m.peninsula;
  if (pen?.fill && layout.north)
    marks.push({type: "path", encode: {update: {path: val(layout.north), fill: val(pen.fill), strokeWidth: val(0)}}});
  for (const {id, name, x, y, d} of paths) {
    const row = rows.get(id);
    const fill = row && regionFill(row, m.classes);
    if (!coast || fill)
      marks.push({
        type: "path",
        encode: {
          update: {
            path: val(d),
            description: val(name + " (" + id + ")"),
            fill: val(fill ?? m.landFill ?? "#ffffff"),
            stroke: val(m.stroke ?? "#222222"),
            strokeWidth: val(coast ? 0 : (m.strokeWidth ?? 0.7)),
            strokeJoin: val("round"),
          },
        },
      });
    patterns.add(d, row?.pattern);
    if (row && x >= 0 && y >= 0 && x <= m.width && y <= m.height) {
      labels.push(...regionLabel(row, x, y, m.fontSize ?? 18, d));
      cards.add(row, x, y, m.fontSize ?? 18);
    }
  }
  const project = koreaProjector(m);
  const size = m.fontSize ?? 18,
    ink = m.stroke ?? "#111111";
  const pins = (m.pins ?? []).flatMap((pin) => {
    const [x, y] = project([pin.lon, pin.lat]);
    return x >= 0 && y >= 0 && x <= m.width && y <= m.height ? [{pin: scaledPin(m, pin), x, y}] : [];
  });
  marks.push(...patterns.marks());
  for (const {pin, x, y} of pins) if (pin.area?.underlay) marks.push(...pinMarks(pin, x, y, size, ink, "area"));
  const thin = {stroke: m.stroke ?? "#222222", strokeWidth: m.strokeWidth ?? 0.7, dash: undefined};
  for (const [path, style] of [
    [layout.context, thin],
    [layout.interior, thin],
    [
      pen?.border && pen.border !== "none" ? layout.divider : "",
      {
        ...thin,
        strokeWidth: pen?.strokeWidth ?? thin.strokeWidth,
        dash: pen?.border === "dashed" ? [4, 2.5] : undefined,
      },
    ],
    [coast, thin],
    [m.boundaries === false ? "" : division, m.provinceLines],
    [outline, m.outline],
  ] as const) {
    if (!path || !style) continue;
    const {stroke, strokeWidth, dash} = style;
    marks.push({
      type: "path",
      encode: {
        update: {
          path: val(path),
          stroke: val(stroke ?? "#101010"),
          strokeWidth: val(strokeWidth ?? 1.3),
          strokeJoin: val("round"),
          fill: val("transparent"),
          ...(dash && {strokeDash: val(dash)}),
        },
      },
    });
  }
  if (m.rivers) marks.push(...koreaRiverMarks(m, layout));
  for (const q of m.insets ?? []) {
    marks.push({
      type: "rect",
      encode: {
        update: {
          x: val(q.x),
          y: val(q.y),
          width: val(q.width),
          height: val(q.height),
          stroke: val(m.stroke ?? "#222"),
          strokeWidth: val(Math.max(m.strokeWidth ?? 0.7, 0.65)),
          fill: val("transparent"),
        },
      },
    });
  }
  for (const route of m.routes ?? []) marks.push(...routeMarks(m, undefined, route));
  for (const {pin, x, y} of pins) {
    marks.push(...pinMarks(pin, x, y, size, ink, pin.area?.underlay ? "caption" : "all"));
    cards.add(pin, x, y, size);
  }
  if (m.frameWidth)
    marks.push({
      type: "rect",
      encode: {
        update: {
          x: val(0),
          y: val(0),
          width: val(m.width),
          height: val(m.height),
          fill: val("transparent"),
          stroke: val(m.stroke ?? "#111111"),
          strokeWidth: val(m.frameWidth),
        },
      },
    });
  if (m.scaleBar) labels.push(...scaleMarks(m.scaleBar, scale));
  return {
    type: "group",
    ...(m.name && {name: m.name}),
    description: [koreaAttribution, m.rivers && riverAttribution, m.peninsula && northAttribution]
      .filter(Boolean)
      .join(" · "),
    encode: {update: {x: val(m.x), y: val(m.y), width: val(m.width), height: val(m.height)}},
    marks: [...marks, ...labels, ...mapLegend(m.classes), ...pinLegendMarks(m), ...cards.marks],
  };
}
