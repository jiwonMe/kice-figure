import {appendDeclarations, freeId, quote, readSource, splitArguments, tidy, unquote, type Source} from "./source.js";
import {coordinates} from "./coordinates.js";
import {setAxes} from "./edit.js";
import type {Frame, Vec} from "./types.js";

export const endpoints = ["xMin", "xMax", "yMin", "yMax"] as const;
export type Endpoint = (typeof endpoints)[number];
const captions = {xLabel: "x", yLabel: "y", originLabel: "O"};
export type CaptionKey = keyof typeof captions;
export type Caption = {key: CaptionKey; value: string; box: Frame};
export function axesInfo(s: Source, boxes: Frame[]) {
  const directive = s.meta.get("axes");
  if (!directive) return;
  const f = splitArguments(directive.value).fields;
  if (f.visible === "false") return;
  const bounds = {xMin: -5, xMax: 5, yMin: -5, yMax: 5};
  for (const key of endpoints) if (f[key] != null) bounds[key] = +f[key];
  const {xMin, xMax, yMin, yMax} = bounds;
  if (!Object.values(bounds).every(Number.isFinite) || xMin >= xMax || yMin >= yMax) return;
  const labels: Caption[] = [];
  // The renderer emits axes first, then ticks and construction annotations.
  // Reuse its boxes, including the loaded font metrics, for hit testing.
  if (f.showLabels !== "false")
    for (const key of Object.keys(captions) as CaptionKey[]) {
      if (key === "originLabel" && !(xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0)) continue;
      const value = f[key] === undefined ? captions[key] : unquote(f[key]);
      const box = boxes[labels.length];
      if (value && box) labels.push({key, value, box});
    }
  return {labels, bounds};
}
/** Coordinate axes are anonymous ClassGeo operands, never user-defined
 * object IDs. Only an axis actually drawn inside the viewport is pickable. */
export function axisPath(s: Source, id: string) {
  if (id !== "@axis:x" && id !== "@axis:y") return;
  const b = axesInfo(s, [])?.bounds;
  if (!b) return;
  const axis = id === "@axis:x" ? "x" : "y";
  if (axis === "x" ? b.yMin > 0 || b.yMax < 0 : b.xMin > 0 || b.xMax < 0) return;
  const fields = splitArguments(s.meta.get("axes")!.value).fields;
  const text = unquote(fields[axis + "Label"] ?? axis).trim();
  const name = /^[A-Za-z가-힣0-9]{1,8}$/.test(text) ? text : axis;
  return {expression: "Axis(" + axis + ")", label: name + "축"};
}
export function stretchAxis(dsl: string, key: Endpoint, value: number, step: number) {
  const bounds = axesInfo(readSource(dsl), [])?.bounds;
  if (!bounds || !Number.isFinite(value)) return dsl;
  const v = step > 0 ? Math.round(value / step) * step : value;
  const [lo, hi] = key[0] === "x" ? [bounds.xMin, bounds.xMax] : [bounds.yMin, bounds.yMax];
  const margin = Math.max(1e-4, step);
  return setAxes(dsl, true, {[key]: tidy(key.endsWith("Min") ? Math.min(hi - margin, v) : Math.max(lo + margin, v))});
}
export function editAxisLabel(
  dsl: string,
  caption: Caption,
  frame: Frame,
  view: {width: number; height: number},
  value: string,
  delta?: Vec,
) {
  const {key, box} = caption;
  const name = value.trim();
  // For a rename keep the axis's own dynamic caption. A freely positioned
  // or typeset label becomes an ordinary editable Text in the same DSL.
  const custom = name && (delta || (name.startsWith("$") && name.endsWith("$")));
  const base = setAxes(dsl, true, {[key]: quote(custom ? "" : name)});
  if (!custom) return {dsl: base, ids: []};
  const c = coordinates(frame, view);
  const p = c.world({x: box.x + box.width / 2 + (delta?.x ?? 0), y: box.y + box.height / 2 + (delta?.y ?? 0)});
  const id = freeId(readSource(dsl), "axis_" + key);
  const math = name.length > 2 && name.startsWith("$") && name.endsWith("$");
  const latin = /^[a-zA-Z]$/.test(name);
  const text = latin ? (key === "originLabel" ? "$\\mathrm{" + name + "}$" : "$" + name + "$") : name;
  const row =
    id +
    ": Text(x=" +
    tidy(p.x) +
    ", y=" +
    tidy(p.y) +
    ", text=" +
    quote(text) +
    ", visible=true, isLatex=" +
    (math || latin) +
    ", fontSize=14)";
  return {dsl: appendDeclarations(base, [], [row]), ids: [id]};
}
