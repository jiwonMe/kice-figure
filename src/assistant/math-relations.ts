import { t } from "../i18n/index.js";
import {addRelation, removeRelation, relationPick, type Condition} from "../math/relations/edit.js";
import {
  describeRelation,
  hasRelations,
  relations,
  titles,
  type Relation,
  type RelationKind,
} from "../math/relations/spec.js";
import {pointKinds, readSource, type Source} from "../math/source.js";
import {check, list, number, text} from "./math-contract.js";

function ratio(value: unknown): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) throw Error(t('길이의 비를 양수 두 개로 지정하세요.'));
  return [number(value[0]), number(value[1])];
}

function params(r: Relation) {
  if (r.kind === "FixedAngle") return {degrees: +((r.value * 180) / Math.PI).toPrecision(12)};
  if (r.kind === "RatioLength") {
    const {r: raw, n, m} = r.row.fields;
    return {ratio: raw !== undefined ? ([+raw, 1] as [number, number]) : ([+n, +m] as [number, number])};
  }
  return {};
}
export function describeConditions(s: Source, ids: string[]) {
  if (!hasRelations(s)) return [];
  return relations(s)
    .filter((r) => ids.includes(r.row.id) || ids.some((id) => r.ids.includes(id)))
    .map((r) => ({
      id: r.row.id,
      kind: r.kind,
      points: r.ids,
      ...params(r),
      target: r.target,
      formula: describeRelation(r),
    }));
}

export function releaseRelations(dsl: string, raw: unknown) {
  for (const id of list(raw)) dsl = removeRelation(readSource(dsl), id);
  return dsl;
}

/** No raw constraint syntax in model replies. A partial update keeps the
 * selected equation's ID, point order, other equations and comments. */
export function editRelations(dsl: string, raw: unknown) {
  if (!Array.isArray(raw) || raw.length > 32) throw Error(t('작도 조건은 32개 이내의 배열로 지정하세요.'));
  for (const item of raw) {
    check(item, ["id", "kind", "points", "ratio", "degrees"], t('작도 조건'));
    const source = readSource(dsl);
    const id = item.id === undefined ? undefined : text(item.id);
    const prev = id === undefined ? undefined : relations(source).find((r) => r.row.id === id);
    if (id !== undefined && !prev) throw Error(t('변경할 작도 조건의 ID를 확인하세요. {0}', id));
    const kind = item.kind === undefined ? prev?.kind : text(item.kind);
    if (!kind || !Object.hasOwn(titles, kind))
      throw Error(t('작도 조건의 종류를 확인하세요. {0}', Object.keys(titles).join(", ")));
    const ids = item.points === undefined && prev ? prev.ids : list(item.points);
    const data: Condition = {kind: kind as RelationKind, ids, ...(prev?.kind === kind && params(prev))};
    if (item.degrees !== undefined) {
      if (kind !== "FixedAngle") throw Error(t('degrees는 FixedAngle에만 지정할 수 있습니다.'));
      data.degrees = number(item.degrees);
    }
    if (item.ratio !== undefined) {
      if (kind !== "RatioLength") throw Error(t('ratio는 RatioLength에만 지정할 수 있습니다.'));
      data.ratio = ratio(item.ratio);
    }
    dsl = addRelation(source, data, id).dsl;
  }
  return dsl;
}

const release =
  /(?:조건|구속|제약|길이비|평행|직각|수직|각도|고정)(?:을|를|만| 조건을?)?\s*(?:풀|해제|삭제|제거)|(?:remove|release|delete).*constraint/i;
const pair = /(\d+(?:\.\d+)?)\s*[:∶대]\s*(\d+(?:\.\d+)?)/;
const size = /(\d+(?:\.\d+)?)\s*(?:°|도|degrees?)/i;
function request(task: string): RelationKind | undefined {
  if (/평행(?!\s*이동)|∥|parallel/i.test(task)) return "ParallelConstraint";
  if (/두\s*각.*같|같은\s*각|각(?:도|의\s*크기)?[을를이가]\s*같|equal\s*angles?/i.test(task)) return "EqualAngle";
  if (/수직(?!\s*(?:선|이등분|축|이동))|직교|⟂|perpendicular/i.test(task)) return "PerpendicularConstraint";
  if (/길이\s*(?:의\s*)?비|길이.*\d\s*[:∶대]\s*\d|ratio\s*length/i.test(task)) return "RatioLength";
  if (/이등변|정삼각형|길이.*(?:같|동일|맞)|같은\s*길이|두\s*변.*같|equal\s*length/i.test(task)) return "EqualLength";
  if (
    /직각|각(?:도|의\s*크기)?[을를]?\s*고정|고정각|fixed\s*angle/i.test(task) ||
    (size.test(task) && /각|∠|apex|angle/i.test(task))
  )
    return "FixedAngle";
}
export function relationGuide(task: string, selected = false) {
  if (!selected && !request(task) && !release.test(task) && !/작도\s*조건|constraint/i.test(task)) return "";
  return 'Use relations for persistent geometry, never hard-code dependent coordinates. Example "relations":[{"kind":"RatioLength","points":["A","B","C","D"],"ratio":[3,2]}] sets AB:CD. EqualLength, ParallelConstraint, PerpendicularConstraint also take AB,CD as four point IDs. FixedAngle uses ["A","B","C"] with vertex B and degrees 0..180. EqualAngle takes a flat list of six IDs. Last independent endpoint adapts. Omit id for new equations. To change a rule use its existing id and changed fields only. To release use "releaseRelations":["rule"]. No target, section headers or condition rows.';
}

// Examples demonstrate the field names and real IDs. Intent detection here
// cannot make changes. Every patch is still proposed for a visual review.
function named(s: Source, task: string) {
  const out: string[] = [];
  const point = (id: string) => pointKinds.has(s.byId.get(id)?.kind ?? "");
  for (const token of task.match(/[A-Za-z_]\w*/g) ?? []) {
    if (point(token)) out.push(token);
    else if (/^[A-Z]{2,3}$/.test(token) && [...token].every(point)) out.push(...token);
  }
  return out;
}
const branch = (k: RelationKind) =>
  k === "EqualLength" || k === "RatioLength"
    ? "length"
    : k === "ParallelConstraint" || k === "PerpendicularConstraint"
      ? "direction"
      : "angle";
export function relationExample(s: Source, task: string, selected: string[]) {
  let kind = request(task);
  const clear = release.test(task);
  if (!kind && !clear) return;
  const pick = relationPick(s, selected);
  const ordered = named(s, task);
  const chosen = pick?.ids ?? selected.filter((id) => pointKinds.has(s.byId.get(id)?.kind ?? ""));
  let points = ordered.length >= 3 ? ordered : chosen.length ? chosen : ordered;
  const rules = relations(s).filter((r) =>
    pick?.rule ? r.row.id === pick.rule : points.length && points.every((id) => r.ids.includes(id)),
  );
  const existing = rules.find((r) => r.kind === kind) ?? rules.find((r) => kind && branch(r.kind) === branch(kind));
  if (clear) {
    const item = existing ?? (rules.length === 1 ? rules[0] : undefined);
    return item ? {releaseRelations: [item.row.id]} : undefined;
  }
  if (!kind) return;
  if (existing) points = existing.ids;
  const properties = (k: RelationKind) => {
    if (k === "FixedAngle") return {degrees: Math.min(180, Number(task.match(size)?.[1] ?? 90))};
    if (k === "RatioLength") {
      const [, a, b] = task.match(pair) ?? [];
      return {ratio: [Number(a) || 2, Number(b) || 1]};
    }
    return {};
  };
  const blank = !s.rows.some((q) => q.section === "objects");
  const numeric = s.rows.filter((q) => q.kind === "FreePoint").map((q) => q.id);
  const count = kind === "FixedAngle" ? 3 : kind === "EqualAngle" ? 6 : 4;
  if (blank) {
    if (count === 6) return;
    const triangle = count === 3 || /삼각형/.test(task);
    const group = triangle ? ["B", "A", "C"] : ["A", "B", "C", "D"];
    const coords = triangle
      ? {A: [-1.5, -1.4], B: [0.7, -1.4], C: [-0.4, 0.6]}
      : {A: [-1.8, -1.5], B: [0.6, -1.5], C: [-1, 1.2], D: [0.9, 0.6]};
    const rows = [
      "AB: Segment(A -> B)",
      ...(triangle ? ["AC: Segment(A -> C)", "BC: Segment(B -> C)"] : ["CD: Segment(C -> D)"]),
    ];
    if (kind === "ParallelConstraint" && triangle) return;
    return {
      axes: false,
      points: coords,
      style: {
        A: {labelPosition: "bottom-left"},
        B: {labelPosition: "bottom-right"},
        C: {labelPosition: "top"},
        ...(!triangle && {D: {labelPosition: "right"}}),
      },
      labels: Object.fromEntries(group.map((id) => [id, id])),
      rows,
      relations: [{kind, points: group, ...properties(kind)}],
    };
  }
  if (!points.length) points = numeric.slice(0, count);
  if (points.length === 3 && /이등변|정삼각형|직각삼각형/.test(task) && !chosen.length && !ordered.length && !existing)
    points = [points[1], points[0], points[2]];
  if (kind === "FixedAngle" && points.length === 4 && /직각/.test(task)) kind = "PerpendicularConstraint";
  if (kind === "ParallelConstraint" && points.length !== 4) return;
  if (
    (kind === "FixedAngle" && points.length !== 3) ||
    (kind === "EqualAngle" && points.length !== 6) ||
    (branch(kind) !== "angle" && ![3, 4].includes(points.length))
  )
    return;
  if (!existing && kind === "EqualLength" && points.length === 3 && /정삼각형/.test(task))
    return {
      relations: [
        {kind, points},
        {kind: "FixedAngle", points, degrees: 60},
      ],
    };
  if (existing) return {relations: [{id: existing.row.id, ...(existing.kind !== kind && {kind}), ...properties(kind)}]};
  return {relations: [{kind, points, ...properties(kind)}]};
}
