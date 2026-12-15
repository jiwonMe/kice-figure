import {mapSheet} from "./layout.js";
import {sheetDefaults} from "./data.js";
import type {KoreaMapMark} from "../korea-map.js";

/** A ready-to-edit field exercise, assembled from the same sheet controls
 * available to students and exam writers in Map Studio. */
export function fieldTripSheet(cx: number, cy: number, k = 1) {
  const map: KoreaMapMark = {
    type: "koreaMap",
    name: "충청 지방 답사 지역",
    level: "city",
    x: 0,
    y: 0,
    width: 320,
    height: 212,
    provinces: ["30", "36", "43", "44"],
    fontSize: 17.2,
    strokeWidth: 0.56,
    detail: 0.14,
    islandMinKm2: 0.8,
    provinceLines: {strokeWidth: 1, dash: [3.6, 1.3, 0.9, 1.3]},
    outline: {strokeWidth: 1.03, mainland: true},
  };
  const ids = ["44800", "43110", "43130"];
  const sheet = sheetDefaults(map, ids, "trip");
  sheet.title = "충청 지방 답사 계획서";
  sheet.fields[0].cells = {
    "44800": "도청 이전에 따른 주변 지역의 변화를 조사한다.",
    "43110": "교통망과 산업 단지의 입지 조건을 살펴본다.",
    "43130": "댐 건설 전후의 토지 이용을 비교한다.",
  };
  return mapSheet(map, sheet, {x: cx - 312 * k, y: cy - 149 * k, width: 624 * k, height: 298 * k}).group;
}
