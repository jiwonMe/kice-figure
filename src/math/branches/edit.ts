import { t } from "../../i18n/index.js";
import {setFields, type Declaration, type Source} from "../source.js";
import type {Vec} from "../types.js";

export type Branch = Vec & {
  index: number;
  peer?: string;
  blocked?: true;
  placement?: {labelPosition: string; labelDistance?: string};
};
export type Branches = {label: string; current: number; options: Branch[]};

const count = {
  Intersect: 20,
  Tangent: 2,
  ParallelTangent: 2,
  ConicTangent: 2,
  QuadTangent: 2,
  QuadFDTangent: 2,
  FuncTangent: 20,
  FuncParallelTangent: 20,
  PolyTangent: 20,
  PolyParallelTangent: 20,
  AsymptotePoint: 4,
};

export function branchSpec(row: Declaration) {
  if (row.section !== "objects" || !Object.hasOwn(count, row.kind)) return;
  const index = row.fields.index ?? "0";
  if (!/^\d+$/.test(index)) return;
  const limit = count[row.kind as keyof typeof count];
  if (+index >= limit) return;
  const label = t(row.kind === "Intersect" ? "교점" : row.kind === "AsymptotePoint" ? "점근선 방향" : "접점");
  return {label, current: +index, limit};
}

function group(row: Declaration) {
  const rest = Object.keys(row.fields)
    .filter((k) => k !== "index")
    .sort()
    .map((k) => [k, row.fields[k]]);
  return JSON.stringify([row.kind, row.positional, rest]);
}

/** Only exchange branches belonging to the exact same constructor. Two
 * points near each other may come from entirely different constructions. */
export function branchOwners(s: Source, row: Declaration) {
  const key = group(row);
  const owners = new Map<number, string[]>();
  for (const q of s.rows) {
    if (q === row || q.kind !== row.kind || group(q) !== key) continue;
    const spec = branchSpec(q);
    if (!spec) continue;
    const values = owners.get(spec.current) ?? [];
    owners.set(spec.current, [...values, q.id]);
  }
  return owners;
}

export function chooseBranch(s: Source, id: string, next: number, peer?: string) {
  const row = s.byId.get(id);
  const spec = row && branchSpec(row);
  if (!row || !spec) throw Error(t('{0}의 위치 후보를 바꿀 수 없습니다.', id));
  if (!Number.isInteger(next) || next < 0 || next >= spec.limit) throw Error(t('{0} 번호를 확인하세요.', spec.label));
  const before = s.lines.join("\n");
  if (next === spec.current) return before;
  const others = branchOwners(s, row).get(next) ?? [];
  if (others.length > 1) throw Error(t('같은 후보에 여러 점이 연결되어 있습니다.'));
  if (others[0] !== peer)
    throw Error(
      others.length ? t('{0}와 위치를 맞바꿀지 확인하세요.', others[0]) : t('같은 작도식의 점만 맞바꿀 수 있습니다.'),
    );
  let dsl = setFields(before, id, {index: next});
  if (!peer) return dsl;
  dsl = setFields(dsl, peer, {index: spec.current});
  // When two named points trade locations, the text follows its point.
  // Retain the two clear spaces the author chose around the geometry.
  const a = s.notes.get(id),
    b = s.notes.get(peer);
  if (
    a?.fields.label &&
    b?.fields.label &&
    a.fields.labelPosition &&
    b.fields.labelPosition &&
    !a.fields.labelOffset &&
    !b.fields.labelOffset
  ) {
    const placement = (q: Declaration) => ({
      labelPosition: q.fields.labelPosition,
      labelDistance: q.fields.labelDistance,
    });
    dsl = setFields(dsl, a.id, placement(b));
    dsl = setFields(dsl, b.id, placement(a));
  }
  return dsl;
}
