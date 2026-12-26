import { t } from "../../i18n/index.js";
import {resolveLinked} from "./implicit.js";
import {isFree, readSource, formatRow, type Source} from "../source.js";
import {numericPoints, bindings, hasRelations, relations, relationError, type Relation} from "./spec.js";
import {nearest, rail, residual, type Positions} from "./locus.js";
import {observe} from "./geometry.js";

const coordinate = (n: number) => String(Math.abs(n) < 1e-12 ? 0 : Number(n.toPrecision(14)));
function positions(source: Source, wanted: string[], rule: Relation): Positions {
  const known = numericPoints(source);
  const missing = wanted.filter((id) => !known.has(id));
  if (missing.length) {
    const extra = observe(source, missing)([]);
    if (!extra) relationError(rule.row, t('기준점의 위치를 계산하지 못했습니다.'));
    for (const [id, p] of extra) known.set(id, p);
  }
  return known;
}
function orderOf(graph: Map<string, string[]>) {
  const wait = new Set(graph.keys()),
    order: string[] = [];
  while (wait.size) {
    const ready = [...wait].find((id) => !graph.get(id)!.some((k) => wait.has(k)));
    if (!ready) return;
    wait.delete(ready);
    order.push(ready);
  }
  return order;
}

/** The exporter parses ClassGeo constraints, but prints its input
 * coordinates. Bake their solution into numeric endpoints for portable
 * output. Keep the equations, comments and all constructions intact. */
export function resolveRelations(s: Source): Source {
  if (!hasRelations(s)) return s;
  const rules = relations(s),
    {groups, graph} = bindings(s, rules);
  const order = orderOf(graph);
  if (!order) return resolveLinked(s, rules);
  for (const id of order) {
    const group = groups.get(id)!;
    if (!isFree(s.byId.get(id)!)) {
      s = resolveLinked(s, group);
      continue;
    }
    const pts = positions(s, [...new Set(group.flatMap((r) => r.ids))], group[0]);
    const p = pts.get(id)!;
    const next = nearest(
      p,
      group.map((r) => rail(r, pts)),
    );
    if (!next) relationError(group[0].row, t('{0}에서 조건을 함께 만족하는 위치가 없습니다.', id));
    if (next === p) continue;
    const q = s.byId.get(id)!;
    const lines = s.lines.slice();
    lines[q.index] = formatRow(q, {}, [coordinate(next.x), coordinate(next.y)]);
    s = readSource(lines.join("\n"));
  }
  const pts = positions(s, [...new Set(rules.flatMap((r) => r.ids))], rules[0]);
  for (const r of rules) {
    const error = residual(r, pts);
    if (!Number.isFinite(error) || Math.abs(error) > 1e-6)
      relationError(r.row, t('입력한 작도 조건을 만족할 수 없습니다. 두 점의 위치와 기준 순서를 확인하세요.'));
  }
  return s;
}
export function solvedSource(dsl: string) {
  if (!dsl.includes("---constraints---")) return dsl;
  const original = readSource(dsl);
  const solved = resolveRelations(original);
  return solved === original ? dsl : solved.lines.join("\n");
}
