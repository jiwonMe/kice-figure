import { t } from "../../i18n/index.js";
import {parentsOf} from "../dependencies.js";
import {formatRow, freeId, pointKinds, readSource, type Source, type Declaration} from "../source.js";
import {describeRelation, isRelation, relations, slots, titles, type RelationKind} from "./spec.js";

export type Condition = {
  kind: RelationKind;
  ids: string[];
  degrees?: number;
  ratio?: [number, number];
};

export function availableRelations(count: number): RelationKind[] {
  if (count === 3) return ["FixedAngle", "EqualLength", "RatioLength", "PerpendicularConstraint"];
  if (count === 4) return ["EqualLength", "RatioLength", "ParallelConstraint", "PerpendicularConstraint"];
  if (count === 6) return ["EqualAngle"];
  return [];
}

/** Three selected points form two sides at the middle vertex. The saved
 * segment equations use all four slots, as in the ClassGeo file format. */
export function expandSelection(kind: RelationKind, ids: string[]) {
  const [a, v, b] = ids;
  if (ids.length === 3 && slots(kind) === 4 && kind !== "ParallelConstraint") return [v, a, v, b];
  return ids;
}

export function editableOrder(ids: string[]) {
  return ids.length === 4 && ids[0] === ids[2] ? [ids[1], ids[0], ids[3]] : ids;
}

export type RelationPick = {ids: string[]; label: string; rule?: string};

/** A selection in the element list and a pair of edges can use the very
 * same point editor. Recover the vertex even when the paths run backwards. */
export function relationPick(s: Source, selected: string[]): RelationPick | undefined {
  if (selected.length === 1) {
    const row = s.byId.get(selected[0]);
    if (!row || !isRelation(row)) return;
    const r = relations(s).find((q) => q.row.id === row.id);
    if (r) return {rule: row.id, ids: editableOrder(r.ids), label: describeRelation(r)};
    return;
  }
  if (selected.length !== 2) return;
  const edges: string[][] = [];
  for (const id of selected) {
    const q = s.byId.get(id);
    if (!q || !["Segment", "Line", "Ray", "Vector"].includes(q.kind)) return;
    const ends = parentsOf(s, q);
    if (ends.length !== 2 || !ends.every((k) => pointKinds.has(s.byId.get(k)!.kind))) return;
    edges.push(ends);
  }
  const [first, second] = edges;
  const pivot = first.find((k) => second.includes(k));
  const ids = pivot
    ? [first.find((k) => k !== pivot)!, pivot, second.find((k) => k !== pivot)!]
    : [...first, ...second];
  if (new Set(ids).size !== ids.length) return;
  return {ids, label: first.join("") + " · " + second.join("")};
}

export function addRelation(s: Source, data: Condition, replace?: string) {
  const {kind, degrees, ratio} = data;
  if (!Object.hasOwn(titles, kind)) throw Error(t('지원하는 작도 조건을 선택하세요.'));
  const ids = expandSelection(kind, data.ids);
  if (ids.length !== slots(kind)) throw Error(t('{0}에 필요한 점을 순서대로 선택하세요.', titles[kind]));
  for (const id of ids) {
    const point = s.byId.get(id);
    if (!point || point.section !== "objects" || !pointKinds.has(point.kind))
      throw Error(t('점 {0}의 선언을 확인하세요.', id));
  }
  const width = ids.length % 3 === 0 ? 3 : 2;
  for (let i = 0; i < ids.length; i += width) {
    if (new Set(ids.slice(i, i + width)).size < width)
      throw Error(
        width === 3 ? t('서로 다른 세 점으로 각을 지정하세요.') : t('한 선분의 양 끝에 서로 다른 점을 지정하세요.'),
      );
  }
  const fields: Record<string, string> = {};
  if (kind === "FixedAngle") {
    if (degrees == null || !Number.isFinite(degrees) || degrees < 0 || degrees > 180)
      throw Error(t('0°에서 180° 사이의 각도를 입력하세요.'));
    fields.deg = String(degrees);
  }
  if (kind === "RatioLength") {
    if (!ratio || ratio.length !== 2 || ratio.some((n) => !Number.isFinite(n) || n <= 0))
      throw Error(t('두 길이의 비에 양수를 입력하세요.'));
    if (ratio.every(Number.isSafeInteger)) {
      fields.n = String(ratio[0]);
      fields.m = String(ratio[1]);
    } else fields.r = String(ratio[0] / ratio[1]);
  }
  const copy = s.lines.slice();
  const previous = replace ? s.byId.get(replace) : undefined;
  if (replace && (!previous || !isRelation(previous))) throw Error(t('변경할 조건을 찾지 못했습니다.'));
  const start = copy.findIndex((q) => q.trim() === "---constraints---");
  let at = copy.findIndex((q) => q.trim() === "---annotations---");
  if (at < 0) at = copy.length;
  if (start < 0) copy.splice(at++, 0, "---constraints---");
  const q: Declaration = {
    id: previous?.id ?? freeId(s, "rule"),
    kind,
    fields,
    positional: ids,
    bracket: false,
    index: previous?.index ?? at,
    section: "constraints",
    comment: previous?.comment ?? "",
  };
  const line = formatRow(q);
  if (previous) copy[previous.index] = line;
  else copy.splice(at, 0, line);
  const dsl = copy.join("\n");
  const items = relations(readSource(dsl));
  const item = items.find((r) => r.row.id === q.id)!;
  if (!item.target) throw Error(t('이 순서로는 움직일 끝점을 찾지 못했습니다. 기준점과 끝점을 바꿔 보세요.'));
  if (items.some((r) => r !== item && r.kind === kind && r.ids.join() === ids.join() && r.value === item.value))
    throw Error(t('이미 같은 조건을 적용했습니다.'));
  return {dsl, item};
}

export function removeRelation(s: Source, id: string) {
  const row = s.byId.get(id);
  if (!row || !isRelation(row)) throw Error(t('해제할 조건을 찾지 못했습니다.'));
  const lines = s.lines.slice();
  lines.splice(row.index, 1);
  if (!s.rows.some((r) => r !== row && r.section === "constraints")) {
    const index = lines.findIndex((q) => q.trim() === "---constraints---");
    if (index >= 0) lines.splice(index, 1);
  }
  return lines.join("\n");
}
