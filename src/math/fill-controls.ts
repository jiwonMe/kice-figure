import { t } from "../i18n/index.js";
import {numericExpression} from "../workspace/numeric-expression.js";
import {translate} from "./edit.js";
import {
  formatRow,
  pathKinds,
  quote,
  readSource,
  setFields,
  tidy,
  unquote,
  type Declaration,
  type Source,
} from "./source.js";
import {construct} from "./construction.js";
import type {Vec} from "./types.js";

export function canBoundFill(s: Source, ids: string[]) {
  return (
    ids.length > 0 &&
    ids.every((id) => {
      const q = s.byId.get(id);
      const note = s.notes.get(id)?.fields;
      return q && pathKinds.has(q.kind) && note?.visible !== "false" && note?.isGuide !== "true";
    })
  );
}

/** Use just the paths picked by the author. Other ink (including coordinate
 * axes and graphs inside a shape) must not subdivide this fill. */
export function fillInside(dsl: string, paths: string[], seed: Vec) {
  if (!canBoundFill(readSource(dsl), paths)) throw Error(t('경계로 사용할 선을 다시 선택하세요.'));
  const edit = construct(dsl, "fill", [seed]);
  const boundaries = quote([...new Set(paths)].join(" "));
  return {...edit, dsl: setFields(edit.dsl, edit.ids[0], {boundaries})};
}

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
    if (n == null) throw Error(t('{0}에 숫자나 계산식을 입력하세요.', name));
    return n;
  }
  const x = value(change.x, "X") ?? start.x,
    y = value(change.y, "Y") ?? start.y;
  const percent = value(change.percent, "불투명도");
  if (percent != null && (percent < 0 || percent > 100)) throw Error(t('불투명도는 0~100%로 입력하세요.'));
  const delta = {x: x - start.x, y: y - start.y};
  const moved = delta.x || delta.y ? translate(dsl, ids, delta) : dsl;
  const s = readSource(moved);
  let changed = false;
  for (const id of ids) {
    const row = s.byId.get(id);
    if (!row || row.kind !== "FillRegion") throw Error(t('음영을 선택하세요.'));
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
