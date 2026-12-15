import type {FigureGroupMark} from "../types.js";
import type {KoreaMapMark} from "./korea-map.js";
import type {BubbleChartMark} from "../charts/bubble-types.js";
import {scaleMap} from "./map-size.js";

export function commuterPlot(cx: number, cy: number, k = 1): BubbleChartMark {
  const unit = (v: number) => +(v * k).toFixed(5);
  return {
    type: "bubbleChart",
    name: "통근·통학 산점도",
    x: cx - unit(100),
    y: cy + unit(66),
    width: unit(209),
    height: unit(152),
    fontSize: unit(15.7),
    tickSize: unit(14.6),
    xAxis: {
      max: 90,
      step: 10,
      hideZero: true,
      cut: {low: 35, high: 75, at: 0.7, wavelength: unit(40), amplitude: unit(1.65)},
      title: {text: "통근·통학 유입 인구"},
      unit: {text: "(만 명)", dx: unit(11), fontSize: unit(13)},
    },
    yAxis: {
      max: 40,
      step: 10,
      hideZero: true,
      title: {
        text: "통\n근\n·\n통\n학\n\n유\n출\n\n인\n구",
        leading: unit(15),
        emptyLineHeight: unit(5),
        fontSize: unit(14),
      },
      unit: {text: "(만 명)", fontSize: unit(13)},
    },
    origin: {text: "0"},
    dotRadius: unit(2.85),
    referenceValue: 1,
    referenceRadius: unit(8),
    fill: "#151515",
    circleWidth: 0,
    strokeWidth: unit(0.85),
    gridWidth: unit(0.62),
    gridDash: [unit(3), unit(2.4)],
    points: [
      [5, 1.5],
      [14, 17],
      [26, 18],
      [84.5, 22.5],
    ].map(([x, y], i) => ({x, y, value: 1, label: {text: ["(가)", "(나)", "(다)", "(라)"][i], knockout: true}})),
  };
}

export function capitalDistrict(cx: number, cy: number, k = 1): KoreaMapMark {
  const fill = "#b2b2b2";
  const m: KoreaMapMark = {
    type: "koreaMap",
    name: "수도권과 서울 확대도",
    x: cx - 163 * k,
    y: cy - 112 * k,
    width: 326,
    height: 224,
    level: "city",
    provinces: ["11", "28", "41"],
    view: {east: 1023370, north: 1976210, km: 302},
    strokeWidth: 0.54,
    stroke: "#242424",
    fontSize: 15.1,
    islandMinKm2: 0.65,
    detail: 0.17,
    provinceLines: {strokeWidth: 0.9, dash: [4, 1, 1, 1]},
    regions: ["41570", "41480", "41650", "41820"].map((id) => ({id, fill})),
    scaleBar: {x: 195, y: 210, km: 25, fontSize: 14.6, strokeWidth: 1.2},
    districtView: {
      x: 169,
      y: 5,
      width: 153,
      height: 128,
      cornerRadius: 4,
      frameWidth: 0.93,
      padding: 5,
      strokeWidth: 0.56,
      bend: 0.16,
      arrowWidth: 13,
      rivers: {ids: ["1000010"], strokeWidth: 0.58, fill: "#ffffff"},
      province: "11",
      regions: ["11530", "11545", "11650", "11680"].map((id) => ({id, fill})),
    },
  };
  return k === 1 ? m : scaleMap(m, k);
}
export function capitalComparison(cx: number, cy: number, k = 1): FigureGroupMark {
  return {
    type: "group",
    name: "수도권 비교 산점도",
    encode: {update: {x: {value: cx - 315 * k}, y: {value: cy - 112 * k}}},
    marks: [commuterPlot(140 * k, 112 * k, k), capitalDistrict(466 * k, 112 * k, k)],
  };
}
