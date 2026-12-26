import { t as tr } from "../../i18n/index.js";
import type {PresetFactory} from "../../assistant/patch.js";
import type {FigureGroupMark, FigureMark} from "../../types.js";
import {assertFigureSchema} from "../../validate.js";
import {placeInFrame} from "../../workspace/layer-resize.js";
import {ensure} from "../fields.js";
import type {Call, Panel} from "../model.js";
import {customTool} from "./compile.js";
import {preserveEdits} from "./merge.js";
import type {ToolSpec} from "./spec.js";

type Point = {x: number; y: number};
type Size = {width: number; height: number};
export type LinkedGroup = FigureGroupMark & {
  parameters: NonNullable<FigureGroupMark["parameters"]>;
  marks: FigureMark[];
  locked?: boolean;
};
export function isLinked(mark: unknown): mark is LinkedGroup {
  const m = mark as Partial<LinkedGroup> | undefined;
  return m?.type === "group" && !!m.parameters && Array.isArray(m.marks);
}
function draw(spec: ToolSpec, create?: PresetFactory) {
  const t = customTool(spec, "user:object", create);
  const panel = t.prepare({}).paint([]);
  ensure(panel.width <= 8190 && panel.height <= 8190, tr('요소 크기를 줄여 주세요.'));
  return {spec: t.spec, panel};
}
function group(panel: Panel, s: number): FigureGroupMark {
  const mark: FigureGroupMark = {type: "group", encode: {update: {x: {value: 0}, y: {value: 0}}}, marks: panel.marks};
  if (s === 1) return mark;
  const origin = {x: 0, y: 0},
    box = {...origin, w: panel.width, h: panel.height};
  return placeInFrame(mark, box, {...origin, w: box.w * s, h: box.h * s}, origin);
}

/** Prepare the same three-way merge as redrawGroup once for transient
 * animation. A stable prefix may stay mounted in the document below it. */
export function previewLayers(current: LinkedGroup, original: Panel) {
  const {scale} = current.parameters;
  const base = group(original, scale).marks!;
  return (next: Panel, retain = 0) => {
    const skip = retain && base.slice(0, retain).every((m, i) =>
      m.name === current.marks[i]?.name && m.type === current.marks[i]?.type &&
      m.name === next.marks[i]?.name && m.type === next.marks[i]?.type) ? retain : 0;
    const visible = group({...next, marks: next.marks.slice(skip)}, scale).marks!;
    const marks = preserveEdits(base.slice(skip), current.marks.slice(skip), visible) as FigureMark[];
    return {skip, marks, width: Math.ceil(next.width * scale), height: Math.ceil(next.height * scale)};
  };
}
function check(mark: LinkedGroup) {
  assertFigureSchema({figureVersion: 1, marks: [mark]});
  return mark;
}

/** An ordinary translated group. Its children are the canonical printable
 * artwork, including after it has been detached or copied to another file. */
export function linkedObject(source: ToolSpec, center?: Point, page?: Size, create?: PresetFactory) {
  const {spec, panel} = draw(source, create);
  const {width, height, checks, warnings} = panel;
  const scale = page ? Math.min(1, (0.94 * page.width) / width, (0.93 * page.height) / height) : 1;
  const p = center ?? {x: (width * scale) / 2, y: (height * scale) / 2};
  const marks = group(panel, scale).marks!;
  const mark = check({
    type: "group",
    name: spec.title,
    marks,
    parameters: {spec, scale},
    encode: {
      update: {
        x: {value: p.x - (width * scale) / 2},
        y: {value: p.y - (height * scale) / 2},
      },
    },
  });
  return {mark, width, height, checks, warnings};
}

export function redrawGroup(current: LinkedGroup, source: ToolSpec, create?: PresetFactory) {
  ensure(!current.locked, tr('잠금을 해제한 뒤 다시 시도하세요.'));
  const {spec: before, scale} = current.parameters;
  const old = draw(before, create).panel;
  const {spec, panel} = draw(source, create);
  const marks = preserveEdits(group(old, scale).marks, current.marks, group(panel, scale).marks) as FigureMark[];
  const update = current.encode?.update;
  const move = (a: "x" | "y", d: number) => {
    const c = update?.[a] as {value?: number} | undefined;
    ensure(!c || typeof c.value === "number", tr('위치가 다른 값에 연결되어 있습니다.'));
    return {value: (c?.value ?? 0) + (d * scale) / 2};
  };
  const mark = check({
    ...current,
    marks,
    parameters: {spec, scale},
    encode: {
      ...current.encode,
      update: {...update, x: move("x", old.width - panel.width), y: move("y", old.height - panel.height)},
    },
  });
  return {mark, checks: panel.checks, warnings: panel.warnings};
}
export function retune(current: LinkedGroup, values: Call["args"], create?: PresetFactory) {
  const {spec} = current.parameters;
  const state = {...spec.state, ...values};
  // Reducing the number of sectors also reduces the available positions
  // for the needle. An explicitly entered out-of-range value still fails.
  for (const [k, control] of Object.entries(customTool(spec).controls)) {
    const limit = spec.elements[control].props?.max as {$state?: string} | undefined;
    if (typeof limit?.$state !== "string" || Object.hasOwn(values, k)) continue;
    const ref = limit.$state.replace(/^\//, "");
    const v = state[k],
      max = state[ref];
    if (Object.hasOwn(values, ref) && typeof max === "number" && typeof v === "number" && v > max) state[k] = max;
  }
  return redrawGroup(current, {...spec, state}, create);
}
export function detach(current: LinkedGroup): FigureGroupMark {
  const {parameters, ...group} = current;
  return group;
}
