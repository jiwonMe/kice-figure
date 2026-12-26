import { t } from "../../i18n/index.js";
import {address, type Sheet} from "../../workspace/sheet.js";
import type {Path} from "../../workspace/figure-path.js";
import {nextId} from "../../science-edit.js";
import {routeStops, type RouteStripMark as Strip} from "./types.js";
import {routePositions} from "./layout.js";
import {insertStop} from "./edit.js";

function extend(m: Strip, i: number, count: number) {
  const stops = m.rows[i].stops;
  if (count <= stops.length) return;
  const last = stops.at(-1)!;
  const label = last.label;
  last.label = last.caption;
  last.caption = label;
  delete last.at;
  while (stops.length < count) stops.push({id: nextId(stops, "S")});
}

/** The two end names go inside their circles. Intermediate names are
 * captions, so a column pasted from a spreadsheet works in both places. */
export function routeSheet(m: Strip, base: Path, i: number): Sheet {
  const {stops} = m.rows[i];
  const fields = (j: number, n: number) =>
    j === 0 || j === n - 1
      ? (["label", "distance", "at", "caption"] as const)
      : (["caption", "distance", "at", "label"] as const);
  const headers = ["지점명", "앞 구간", "위치 %", "보조 글자"];
  return {
    headers,
    rows: stops.map((p, j) =>
      fields(j, stops.length).map((k) => {
        if (k === "at")
          return j === 0 || j === stops.length - 1
            ? {value: j ? 100 : 0, locked: true}
            : {value: p.at == null ? "" : +(p.at * 100).toFixed(8)};
        return {value: p[k]?.text ?? "", locked: j === 0 && k === "distance"};
      }),
    ),
    write({row, col}, matrix) {
      const end = row + matrix.length;
      if (end > routeStops || matrix.some((r) => col + r.length > headers.length))
        throw Error(t('지점은 한 경로에 {0}개까지 넣을 수 있습니다. 표의 행과 열을 확인하세요.', routeStops));
      const next = structuredClone(m);
      extend(next, i, end);
      const r = next.rows[i];
      matrix.forEach((cells, j) =>
        cells.forEach((raw, k) => {
          const idx = row + j;
          const key = fields(idx, r.stops.length)[col + k],
            p = r.stops[idx];
          const value = raw.trim(),
            cell = address(idx, col + k);
          if (key === "at") {
            if (!value) {
              delete p.at;
              return;
            }
            const n = Number(value.replace(/%$/, "").trim());
            if (!idx || idx === r.stops.length - 1) {
              if (n !== (idx ? 100 : 0)) throw Error(t('{0} 출발은 0, 도착은 100입니다.', cell));
              return;
            }
            if (!(n > 0 && n < 100)) throw Error(t('{0} 출발지에서부터의 비율을 0과 100 사이로 입력하세요.', cell));
            p.at = n / 100;
          } else {
            if (!idx && key === "distance" && value) throw Error(t('{0} 출발지의 앞 구간은 비워 두세요.', cell));
            if (value) p[key] = {...p[key], text: value};
            else delete p[key];
          }
        }),
      );
      routePositions(r);
      return [[base, next]];
    },
    ...(stops.length < routeStops && {append: () => [[base, insertStop(m, i, stops.length - 1).next]]}),
  };
}
