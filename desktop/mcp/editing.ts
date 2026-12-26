import {t} from "../../src/i18n/index.js";
import {applyResult, type StepChange} from "../../src/assistant/patch.js";
import {assertFigureSchema} from "../../src/validate.js";
import {editLayers, layerLocks, selectLayers, type LayerCommand} from "../../src/workspace/layer-selection.js";
import {child, markPath, node, type RecordNode} from "../../src/workspace/figure-path.js";
import {createObject, type ObjectKind} from "../../editor/objects.js";
import {elements} from "./elements.js";

export type Edit = {patch: StepChange[]} | {command: LayerCommand; layers: string[]; offset?: {x: number; y: number}};

export function edit(figure: unknown, change: Edit, hidden = new Set<string>()) {
  const source = assertFigureSchema(figure);
  if ("patch" in change) {
    return applyResult(source, {patch: change.patch, done: true, summary: ""}, {hidden}, undefined,
      (key, at, page) => elements.has(key) ? createObject(key as ObjectKind, page ?? {
        width: typeof source.width === "number" ? source.width : 660,
        height: typeof source.height === "number" ? source.height : 353,
      }, 0, at) : undefined).doc;
  }
  const {layers, command, offset} = change;
  if (selectLayers(source, layers).length !== layers.length) throw Error(t('레이어 ID와 중복 선택을 확인하세요.'));
  if (command === "duplicate") {
    const bytes = layers.reduce((sum, id) => sum + JSON.stringify(node(source, id)).length, 0);
    if (bytes > 8 * 1024 * 1024) throw Error(t('복제할 레이어가 너무 큽니다.'));
  }
  const result = editLayers(source, layers, hidden, command, offset);
  if (!result) throw Error(t('레이어를 변경할 수 없습니다. 선택 위치와 순서를 확인하세요.'));
  for (const id of [...layerLocks(source), ...hidden]) {
    if (JSON.stringify(node(result.doc, id)) !== JSON.stringify(node(source, id)))
      throw Error(t('잠겼거나 숨겨진 레이어를 수정하거나 순서를 바꿀 수 없습니다. {0}', id));
  }
  return assertFigureSchema(result.doc);
}

export function inspect(figure: unknown, layer: string | undefined, offset: number, count: number) {
  const doc = assertFigureSchema(figure);
  if (layer !== undefined) {
    const mark = node(doc, layer);
    if (!mark?.type) throw Error(t('레이어 ID를 확인하세요.'));
    return {layer, path: "/" + markPath(layer).join("/"), mark};
  }
  const layers = [];
  const pending: {mark: RecordNode; id: string; locked: boolean}[] = [];
  function push(marks: RecordNode[], parent: string, locked: boolean) {
    for (let i = marks.length - 1; i >= 0; i--) pending.push({mark: marks[i], id: child(parent, i), locked});
  }
  push(doc.marks ?? [], "", false);
  let total = 0;
  while (pending.length) {
    const {mark, id, locked} = pending.pop()!;
    const fixed = locked || !!mark.locked;
    if (mark.type === "group") push(mark.marks ?? [], id, fixed);
    if (total++ < offset || layers.length >= count) continue;
    const attrs = mark.encode?.update;
    const summary: RecordNode = {};
    for (const key of ["name", "text", "x", "y", "width", "height", "fill", "stroke", "fontSize"]) {
      const value = mark[key] ?? attrs?.[key]?.value;
      if (typeof value === "number" || typeof value === "string") summary[key] = typeof value === "string" ? value.slice(0, 160) : value;
    }
    layers.push({id, path: "/" + markPath(id).join("/"), type: mark.type, locked: fixed, ...summary});
  }
  return {page: doc.page ?? {width: doc.width, height: doc.height}, total, layers,
    ...(offset + layers.length < total && {nextOffset: offset + layers.length})};
}
