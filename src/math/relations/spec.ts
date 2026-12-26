import { t } from "../../i18n/index.js";
import {isFree, pointKinds, type Source, type Declaration} from "../source.js";
import type {Positions} from "./locus.js";
import {linkedPoints} from "../dependencies.js";

export function numericPoints(s: Source): Positions {
  const points: Positions = new Map();
  for (const q of s.rows) if (isFree(q)) points.set(q.id, {x: +q.positional[0], y: +q.positional[1]});
  return points;
}

export const titles = {
  EqualLength: t("같은 길이"),
  RatioLength: t("길이의 비"),
  ParallelConstraint: t("평행"),
  PerpendicularConstraint: t("수직"),
  FixedAngle: t("각도 고정"),
  EqualAngle: t("같은 각"),
} as const;
export type RelationKind = keyof typeof titles;
export type Relation = {
  row: Declaration;
  kind: RelationKind;
  ids: string[];
  value: number;
  /** The last editable endpoint is preferred. Never use a vertex as
   * an endpoint or move a point on both sides of an equation this way. */
  end?: number;
  target?: string;
};

export const slots = (kind: RelationKind) => (kind === "FixedAngle" ? 3 : kind === "EqualAngle" ? 6 : 4);
export const endpoints = (kind: RelationKind) =>
  kind === "FixedAngle" ? [2, 0] : kind === "EqualAngle" ? [5, 3, 2, 0] : [3, 2, 1, 0];
export const isRelation = (q: Declaration) => q.section === "constraints" && Object.hasOwn(titles, q.kind);
export const hasRelations = (s: Source) => s.rows.some(isRelation);
export function relationError(row: Declaration, message: string): never {
  throw Error(t('{0}행 · {1} · {2}', row.index + 1, row.id, message));
}

export function relationValue(row: Declaration) {
  const f = row.fields;
  if (row.kind === "FixedAngle") {
    const angle = f.rad !== undefined ? +f.rad : (+f.deg * Math.PI) / 180;
    if (!Number.isFinite(angle) || angle < 0 || angle > Math.PI)
      relationError(row, t('각도는 0°에서 180° 사이로 입력하세요.'));
    return angle;
  }
  if (row.kind === "RatioLength") {
    const ratio = f.r !== undefined ? +f.r : +f.n / +f.m;
    if (!Number.isFinite(ratio) || ratio <= 0 || (f.r === undefined && (+f.n <= 0 || +f.m <= 0)))
      relationError(row, t('길이의 비에 양수를 입력하세요.'));
    return ratio;
  }
  return 1;
}

/** Geometry from a parsed file. There is no state in the drawing other
 * than the standard ClassGeo constraints and the resulting coordinates. */
export function relations(s: Source): Relation[] {
  const plan: Relation[] = [];
  for (const row of s.rows) {
    if (!isRelation(row)) continue;
    const ids = row.positional,
      kind = row.kind as RelationKind;
    if (ids.length !== slots(kind)) relationError(row, t('{0} 조건에 점 {1}개가 필요합니다.', titles[kind], slots(kind)));
    for (const id of ids) {
      const q = s.byId.get(id);
      if (!q || q.section !== "objects" || !pointKinds.has(q.kind))
        relationError(row, t('점 {0}의 선언을 확인하세요.', id));
    }
    const value = relationValue(row);
    const end = endpoints(kind).find((i) => {
      const id = ids[i];
      const anchors = new Set(
        linkedPoints(
          s,
          ids.filter((_, j) => i !== j),
        ),
      );
      if (anchors.has(id)) return false;
      return linkedPoints(s, [id]).some((k) => {
        if (anchors.has(k)) return false;
        const q = s.byId.get(k)!;
        return isFree(q) || q.kind !== "FreePoint" || q.positional.some((v) => /\$\{[^}]*[a-zA-Z_]/.test(v));
      });
    });
    plan.push({row, kind, ids, value, ...(end !== undefined && {end, target: ids[end]})});
  }
  return plan;
}

export function describeRelation({kind, ids, value, row}: Relation) {
  const angle = (i: number) => "∠" + ids.slice(i, i + 3).join("");
  if (kind === "FixedAngle") return angle(0) + " = " + Number(((value * 180) / Math.PI).toFixed(4)) + "°";
  if (kind === "EqualAngle") return angle(0) + " = " + angle(3);
  const a = ids[0] + ids[1],
    b = ids[2] + ids[3];
  if (kind === "RatioLength") {
    const {n, m, r} = row.fields;
    const pair = r === undefined && n && m ? n + " ∶ " + m : Number(value.toPrecision(6)) + " ∶ 1";
    return a + " ∶ " + b + " = " + pair;
  }
  return a + {EqualLength: " = ", ParallelConstraint: " ∥ ", PerpendicularConstraint: " ⟂ "}[kind] + b;
}

export function bindings(s: Source, rules: Relation[]) {
  const groups = new Map<string, Relation[]>();
  for (const rule of rules) {
    if (!rule.target) continue;
    const group = groups.get(rule.target) ?? [];
    group.push(rule);
    groups.set(rule.target, group);
  }
  const graph = new Map<string, string[]>();
  for (const [target, group] of groups) {
    const parents = new Set(group.flatMap((r) => r.ids));
    parents.delete(target);
    graph.set(target, linkedPoints(s, [...parents]));
  }
  return {groups, graph};
}
