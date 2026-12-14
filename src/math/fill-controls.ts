import {numericExpression} from "../workspace/numeric-expression.js";
import {translate} from "./edit.js";
import {formatRow, quote, readSource, tidy, unquote, type Declaration} from "./source.js";
import type {Vec} from "./types.js";

export function fillTone(row: Declaration) {
  const hatch = unquote(row.fields.pattern) === "hatch";
  const alpha = +(row.fields.fillOpacity ?? (hatch ? 1 : 0.16));
  return {hatch, percent: Number.isFinite(alpha) ? tidy(alpha * 100) : undefined};
}

export type ShadeChange = {hatch?: boolean; percent?: string; x?: string; y?: string};
export function editFills(dsl: string, ids: string[], start: Vec, change: ShadeChange) {
  function value(raw: string | undefined, name: string) {
    if (!raw?.trim()) return;
    const n = numericExpression(raw);
    if (n == null) throw Error(name + "에 숫자나 계산식을 입력하세요.");
    return n;
  }
  const x = value(change.x, "X") ?? start.x,
    y = value(change.y, "Y") ?? start.y;
  const percent = value(change.percent, "불투명도");
  if (percent != null && (percent < 0 || percent > 100)) throw Error("불투명도는 0~100%로 입력하세요.");
  const delta = {x: x - start.x, y: y - start.y};
  const moved = delta.x || delta.y ? translate(dsl, ids, delta) : dsl;
  const s = readSource(moved);
  let changed = false;
  for (const id of ids) {
    const row = s.byId.get(id);
    if (!row || row.kind !== "FillRegion") throw Error("음영을 선택하세요.");
    const prior = fillTone(row);
    const tone = change.hatch != null && change.hatch !== prior.hatch;
    const opacity = percent ?? (tone ? (change.hatch ? 100 : 16) : undefined);
    if (!tone && (opacity == null || opacity === prior.percent)) continue;
    changed = true;
    s.lines[row.index] = formatRow(row, {
      ...(tone && {pattern: quote(change.hatch ? "hatch" : "solid")}),
      ...(opacity != null && {fillOpacity: tidy(opacity / 100)}),
    });
  }
  return {dsl: changed ? s.lines.join("\n") : moved, ids};
}
