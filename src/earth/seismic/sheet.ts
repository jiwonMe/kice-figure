import { t } from "../../i18n/index.js";
import type {SeismicMapMark as MapMark} from "./types.js";
import {stationLimit} from "./types.js";
import {address, type Sheet} from "../../workspace/sheet.js";
import type {Path} from "../../workspace/figure-path.js";
import {addStation, clearDistance} from "./parts.js";
import {removeStation} from "./edit.js";

/** Keep station IDs independent of their captions so the construction survives renaming. */
export function stationSheet(m: MapMark, base: Path): Sheet {
  const headers = [t("이름"), "X", "Y", t("거리 (km)"), t("방향 (°)")];
  return {
    headers,
    rows: m.stations.map((s) => [
      {value: s.label?.text ?? ""},
      {value: s.x},
      {value: s.y},
      {value: s.distance ? +s.distance.toFixed(6) : ""},
      {value: s.bearing ?? 45},
    ]),
    write({row, col}, rows) {
      if (row + rows.length > stationLimit || rows.some((r) => r.length + col > headers.length))
        throw Error(t('관측소는 {0}곳까지 입력할 수 있습니다. 붙여넣을 행과 열을 확인하세요.', stationLimit));
      let next = {...m, stations: m.stations.slice()};
      while (next.stations.length < row + rows.length) next = addStation(next)!.next;
      rows.forEach((values, k) => {
        const i = row + k;
        values.forEach((raw, j) => {
          const c = col + j,
            txt = raw.trim();
          const s = {...next.stations[i]};
          if (!c) {
            if (txt) s.label = {...s.label, text: txt};
            else delete s.label;
          } else if (c === 3 && !txt) {
            next = clearDistance(next, i);
            return;
          } else if (c === 4 && !txt) delete s.bearing;
          else {
            const n = Number(txt.replace(/\s*(?:km|°)$/i, ""));
            if (!txt || !Number.isFinite(n) || (c === 3 && n <= 0))
              throw Error(
                address(i, c) +
                  " " +
                  headers[c] +
                  (c === 3 ? t('에 양수를 입력하거나 비워 두세요.') : t('에 숫자를 입력하세요.')),
              );
            if (c === 1) s.x = n;
            else if (c === 2) s.y = n;
            else if (c === 3) s.distance = n;
            else s.bearing = n;
          }
          next.stations[i] = s;
        });
      });
      return [[base, next]];
    },
    ...(m.stations.length > 1 && {removeRow: (i: number) => [[base, removeStation(m, m.stations[i].id)]]}),
    ...(m.stations.length < stationLimit && {append: () => [[base, addStation(m)!.next]]}),
  };
}
