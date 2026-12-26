import { t } from "../../i18n/index.js";
import {address, type Sheet} from "../../workspace/sheet.js";
import type {Path} from "../../workspace/figure-path.js";
import {checkProfile, round} from "./geometry.js";
import {nextSite} from "./edit.js";
import {removeSites} from "./topology.js";
import {maxSites, type TerrainProfileMark as Profile} from "./types.js";

function extend(m: Profile, count: number): Profile {
  if (m.points.length >= count) return m;
  const points = m.points.slice();
  const start = points.length;
  const last = points[start - 1];
  const full = last.at === 1;
  const from = full ? start - 2 : start - 1;
  const left = points[from].at;
  for (let i = from + 1; i < count; i++) {
    const at = round(left + ((1 - left) * (i - from)) / (count - 1 - from));
    if (i < start) points[i] = {...last, at};
    else points.push({...nextSite({...m, points}, {x: 0, y: m.height}), at, elevation: last.elevation});
  }
  return {...m, points};
}

/** Validate the entire paste once. This permits a new row order or scale
 * without an invalid intermediate point or losing a linked guide's ID. */
export function profileSheet(m: Profile, base: Path): Sheet {
  const headers = [t("이름"), t("가로 (%)"), t("고도"), t("관측값")];
  return {
    headers,
    rows: m.points.map((p) => [
      {value: p.label?.text ?? ""},
      {value: round(p.at * 100)},
      {value: p.elevation},
      {value: p.note?.text ?? ""},
    ]),
    write({row, col}, matrix) {
      const end = row + matrix.length;
      if (end > maxSites || matrix.some((r) => col + r.length > headers.length))
        throw Error(t('단면 지점은 {0}개까지 입력할 수 있습니다. 붙여넣을 행과 열을 확인하세요.', maxSites));
      const next = structuredClone(extend(m, end));
      matrix.forEach((values, r) => {
        const i = r + row,
          p = next.points[i];
        values.forEach((raw, c) => {
          const j = col + c,
            v = raw.trim(),
            cell = address(i, j);
          if (j === 0 || j === 3) {
            const field = j === 0 ? "label" : "note";
            if (!v) delete p[field];
            else p[field] = {...p[field], text: v};
          } else {
            const cleaned = v.replace(j === 1 ? /\s*%$/ : /\s*m$/i, "").replace(/[−–]/g, "-");
            const n = Number(cleaned);
            if (!cleaned.trim() || !Number.isFinite(n)) throw Error(t('{0} {1}에 숫자를 입력하세요.', cell, headers[j]));
            if (j === 1) {
              if (n < 0 || n > 100) throw Error(t('{0} 가로 위치는 0~100% 사이여야 합니다.', cell));
              p.at = round(n / 100);
            } else p.elevation = n;
          }
        });
      });
      for (const [i, p] of next.points.entries()) {
        if (i && p.at <= next.points[i - 1].at)
          throw Error(t('{0}과 {1} 가로 위치를 왼쪽부터 증가하도록 입력하세요.', address(i - 1, 1), address(i, 1)));
        if (p.elevation < (m.datum ?? 0) || p.elevation > m.ceiling)
          throw Error(t('{0} 고도는 {1}~{2} 사이여야 합니다.', address(i, 2), (m.datum ?? 0), m.ceiling));
      }
      checkProfile(next);
      return [[base, next]];
    },
    ...(m.points.length > 2 && {removeRow: (i: number) => [[base, removeSites(m, [m.points[i].id])]]}),
    ...(m.points.length < maxSites && {append: () => [[base, extend(m, m.points.length + 1)]]}),
  };
}
