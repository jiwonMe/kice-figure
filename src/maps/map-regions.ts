import {captionFace, lineStep, type MapCaptionStyle} from "./caption-style.js";
import {checkCategoryIds, resolveCategory, type MapCategories} from "./categories/model.js";
import {bareLeader, hubCaption, leaderSegments, singleTip} from "./map-leader.js";
import type {CardStyle} from "../diagrams/card-types.js";
import type {InkPattern} from "../drawing/pattern-motifs.js";
import {bindText} from "../print/text-source.js";
import type {Mark} from "vega";

export interface MapRegion extends MapCaptionStyle {
  id: string;
  category?: string;
  fill?: string;
  pattern?: InkPattern;
  value?: number;
  label?: string;
  card?: CardStyle;
  dx?: number;
  dy?: number;
  fontSize?: number;
  labelFill?: string;
  haloWidth?: number;
  leader?: boolean;
  leaderWidth?: number;
  /** A fork connects a single label to several separate land masses. */
  leaderStyle?: "straight" | "elbow" | "fork";
  leaderRun?: number;
  leaderCount?: number;
  /** Optional fractional coordinates in each visible part, largest first. Null selects the interior automatically. */
  leaderTips?: ({x: number; y: number} | null)[];
  /** A fork whose joint, rather than a caption, is the common endpoint. */
  leaderOnly?: boolean;
  /** Regions with the same junction in map-frame units move as one. Caption offsets remain independent. */
  leaderHub?: {x: number; y: number; label?: string; dx?: number; dy?: number};
  /** Connect beside a specific line of a multiline label, counted from 1. */
  leaderLine?: number;
  radius?: number;
  symbolFill?: string;
}
export interface MapClasses {
  breaks: number[];
  colors: string[];
  legend?: {x: number; y: number; fontSize?: number; labels?: string[]};
}

// The lower endpoint belongs to the higher bin. No observation is different from zero.
export function regionFill(r: MapRegion, classes?: MapClasses) {
  if (r.fill !== undefined) return r.fill;
  if (r.value === undefined) return;
  if (!classes) throw new TypeError("A map region value requires classes");
  const bin = classes.breaks.findIndex((stop) => r.value! < stop);
  return classes.colors[bin < 0 ? classes.breaks.length : bin];
}

export function validateRegions(
  rows: MapRegion[],
  ids: readonly string[],
  classes?: MapClasses,
  categories?: MapCategories,
) {
  if (categories) checkCategoryIds(categories);
  if (classes) {
    const {breaks, colors, legend} = classes;
    if (breaks.some((n, i) => i > 0 && n <= breaks[i - 1]))
      throw new TypeError("classes.breaks must be strictly increasing");
    if (colors.length !== breaks.length + 1) throw new TypeError("classes.colors needs one more entry than breaks");
    if (legend?.labels && legend.labels.length !== colors.length)
      throw new TypeError("legend.labels must match classes.colors");
  }
  const result = new Map<string, MapRegion>();
  const index = rows.length > 8 ? new Set(ids) : undefined;
  for (const row of rows) {
    if (!(index?.has(row.id) ?? ids.includes(row.id)))
      throw new TypeError(`Unknown map region or country ID: ${row.id}`);
    if (result.has(row.id)) throw new TypeError(`Duplicate region ID: ${row.id}`);
    regionFill(row, classes);
    result.set(row.id, resolveCategory(row, categories));
  }
  return result;
}

const val = <const T>(value: T) => ({value});
export function regionLabel(r: MapRegion, x: number, y: number, defaultSize: number, shape = ""): Mark[] {
  if (!Number.isFinite(x + y)) return [];
  const out: Mark[] = [];
  const size = r.fontSize ?? defaultSize;
  const dx = r.dx ?? 0,
    dy = r.dy ?? 0;
  const radius = r.radius ?? 0;
  if (radius > 0)
    out.push({
      type: "symbol",
      encode: {
        update: {
          x: val(x),
          y: val(y),
          shape: val("circle"),
          size: val(4 * radius * radius),
          fill: val(r.symbolFill ?? "#111111"),
        },
      },
    });
  if ((!r.label && !bareLeader(r)) || r.card) return out;
  const hub = hubCaption(r, size);
  const lines = (hub?.label ?? r.label ?? "").split("\n");
  const segments = leaderSegments(r, {x, y}, defaultSize, shape);
  if (segments) {
    for (const [a, b] of segments)
      out.push({
        type: "rule",
        encode: {
          update: {
            x: val(a.x),
            y: val(a.y),
            x2: val(b.x),
            y2: val(b.y),
            strokeWidth: val(r.leaderWidth ?? 0.85),
            stroke: val("#181818"),
          },
        },
      });
  } else if (r.leader) {
    const p = singleTip(r, {x, y}, shape);
    const tx = dx + (x - p.x),
      ty = dy + (y - p.y);
    const distance = Math.hypot(tx, ty);
    const gap =
      Math.min(
        ...[
          (Math.max(...lines.map((q) => Math.max(0.52, q.length * 0.53))) * 0.5 * size) / Math.abs(tx),
          (lines.length * 0.55 * size) / Math.abs(ty),
        ],
      ) +
      (0.09 * size) / distance;
    if (distance > 0 && 1 - gap > radius / distance) {
      out.push({
        type: "rule",
        encode: {
          update: {
            x: val(p.x + (tx * radius) / distance),
            y: val(p.y + (ty * radius) / distance),
            x2: val(p.x + tx * (1 - gap)),
            y2: val(p.y + ty * (1 - gap)),
            strokeWidth: val(r.leaderWidth ?? 0.85),
            stroke: val("#181818"),
          },
        },
      });
    }
  }
  if (bareLeader(r) && !hub?.label) return out;
  const start = out.length;
  for (const [i, text] of lines.entries()) {
    const label = {
      x: val(hub?.x ?? x + dx),
      y: val((hub?.y ?? y + dy) + (i - (lines.length - 1) / 2) * lineStep(r, size)),
      text: val(text),
      ...(r.labelFont && {font: val(captionFace(r)!)}),
      fontSize: val(size),
      align: val("center"),
      baseline: val("middle"),
    };
    const halo = r.haloWidth ?? size * 0.17;
    if (halo > 0)
      out.push({
        type: "text",
        aria: false,
        encode: {update: {...label, stroke: val("#ffffff"), strokeWidth: val(halo), strokeJoin: val("round")}},
      });
    out.push({type: "text", encode: {update: {...label, fill: val(r.labelFill ?? "#101010")}}});
  }
  bindText(out, start, hub ? r.leaderHub! : r, "label", "block");
  return out;
}
export function binLabel(breaks: number[], i: number) {
  if (!i) return `${breaks[0]} 미만`;
  if (i === breaks.length) return `${breaks[i - 1]} 이상`;
  return `${breaks[i - 1]} 이상 ${breaks[i]} 미만`;
}
export function mapLegend(classes?: MapClasses): Mark[] {
  if (!classes?.legend) return [];
  const {x, y, fontSize: size = 13, labels} = classes.legend;
  const marks: Mark[] = [];
  classes.colors.forEach((color, i) => {
    const top = y + i * size * 1.55;
    marks.push(
      {
        type: "rect",
        encode: {
          update: {
            x: val(x),
            y: val(top),
            width: val(size * 1.45),
            height: val(size),
            fill: val(color),
            stroke: val("#222"),
            strokeWidth: val(0.8),
          },
        },
      },
      {
        type: "text",
        encode: {
          update: {
            x: val(x + size * 1.9),
            y: val(top + size * 0.5),
            baseline: val("middle"),
            fontSize: val(size),
            text: val(labels?.[i] ?? binLabel(classes.breaks, i)),
          },
        },
      },
    );
  });
  return marks;
}
