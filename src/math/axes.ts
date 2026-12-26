import { t } from "../i18n/index.js";
import {
  appendDeclarations,
  axisLetter,
  axisText,
  checkWidth,
  freeId,
  quote,
  readSource,
  splitArguments,
  tidy,
  unquote,
  type Source,
} from "./source.js";
import {coordinates} from "./coordinates.js";
import {displayLabel, rowLabel, setAxes, updateLabel} from "./edit.js";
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
  return {expression: "Axis(" + axis + ")", label: t("{0}축", name)};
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
  let base = setAxes(dsl, true, {[key]: quote(custom ? "" : name)});
  if (!custom) return {dsl: base, ids: []};
  const c = coordinates(frame, view);
  const p = c.world({x: box.x + box.width / 2 + (delta?.x ?? 0), y: box.y + box.height / 2 + (delta?.y ?? 0)});
  const id = freeId(readSource(dsl), "axis_" + key);
  const prefix = "# kice axis " + key + ": ";
  if (id !== "axis_" + key || base.includes(prefix)) {
    const lines = readSource(base).lines.filter((line) => !line.startsWith(prefix));
    if (id !== "axis_" + key) lines.splice(lines.findIndex((line) => line.startsWith("@axes:")) + 1, 0, prefix + id);
    base = lines.join("\n");
  }
  const text = axisLetter(key, name);
  const math = text.length > 2 && text.startsWith("$") && text.endsWith("$");
  const row =
    id +
    ": Text(x=" +
    tidy(p.x) +
    ", y=" +
    tidy(p.y) +
    ", text=" +
    quote(text) +
    ", visible=true, isLatex=" +
    math +
    ", fontSize=14)";
  return {dsl: appendDeclarations(base, [], [row]), ids: [id]};
}

/** The inspector and the canvas edit the same label, even after it has
 * been placed by hand or moved to avoid a collision with the origin. */
export function axisNames(s: Source) {
  const fields = splitArguments(s.meta.get("axes")?.value ?? "").fields;
  return (Object.keys(captions) as CaptionKey[]).map((key) => {
    const name = fields[key] == null ? captions[key] : unquote(fields[key]);
    const placed = name === "" ? axisText(s, key) : undefined;
    return {key, value: placed ? displayLabel(rowLabel(s, placed)) : name, id: placed?.id};
  });
}
type Layout = {labels: Frame[]; inspection: {frame?: Frame}; scene: {width: number; height: number}};
export function setAxisName(dsl: string, key: CaptionKey, raw: string, layout?: Layout) {
  const s = readSource(dsl);
  const {value, id} = axisNames(s).find((item) => item.key === key)!;
  const name = raw.trim();
  if (value === name) return dsl;
  if (id) return updateLabel(dsl, id, name);
  if (name.length < 3 || !name.startsWith("$") || !name.endsWith("$")) return setAxes(dsl, true, {[key]: quote(name)});
  const axes = axesInfo(s, layout?.labels ?? []);
  const frame = layout?.inspection.frame ?? s.frame;
  if (!layout || !frame || !axes) throw Error(t('축 이름에 수식을 넣으려면 좌표축과 작도 영역을 먼저 설정하세요.'));
  let caption = axes.labels.find((v) => v.key === key);
  if (!caption) {
    // A deleted caption has no measured box. Approximate the 9pt glyph
    // centre in print mm when the inspector restores it as a formula.
    const {xMax, yMax} = axes.bounds;
    const c = coordinates(frame, layout.scene);
    const p = c.canvas({x: key === "xLabel" ? xMax : 0, y: key === "yLabel" ? yMax : 0});
    const unitsPerMm = layout.scene.width / checkWidth(s.mm);
    const [dx, dy] = {xLabel: [0.95, 2.1], yLabel: [1.65, 1.3], originLabel: [2.05, 2.05]}[key];
    caption = {
      key,
      value,
      box: {
        x: p.x + (p.x < (dx + 1) * unitsPerMm ? dx : -dx) * unitsPerMm,
        y: p.y + (layout.scene.height - p.y < (dy + 1.3) * unitsPerMm ? -dy : dy) * unitsPerMm,
        width: 0,
        height: 0,
      },
    };
  }
  return editAxisLabel(dsl, caption, frame, layout.scene, name).dsl;
}
