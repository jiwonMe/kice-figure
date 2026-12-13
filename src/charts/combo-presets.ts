import type {ComboChartMark as Chart} from "./combo-types.js";

export function makeCombo(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    x: cx - 147 * k,
    y: cy + 77 * k,
    width: 294 * k,
    height: 182 * k,
    fontSize: 16 * k,
    strokeWidth: k,
    categories: ["(가)", "(나)", "(다)", "(라)", "(마)"],
    left: {max: 100, step: 20, title: {text: "(%)"}},
    right: {max: 200, step: 40, title: {text: "(명)"}},
    series: [
      {name: "비율", kind: "bar", axis: "left", values: [30, 65, 40, 80, 20], fill: "#ccc"},
      {name: "인원", kind: "line", axis: "right", values: [120, 90, 170, 130, 110], marker: "circle"},
    ],
    grid: "left",
    categoryTicks: "between",
    barWidth: 24 * k,
    legend: {x: 68 * k, y: 39 * k, columns: 2, padding: 6 * k, gap: 8 * k},
  };
}

export function makeClimate(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    name: "월별 기온과 강수량",
    x: cx - 124 * k,
    y: cy + 114 * k,
    width: 248 * k,
    height: 212 * k,
    fontSize: 16 * k,
    strokeWidth: k,
    categories: Array.from({length: 12}, (_, i) => String(i + 1)),
    left: {min: -10, max: 30, step: 10, title: {text: "기온\n(℃)", dy: -6 * k}},
    right: {max: 400, step: 100, title: {text: "강수량\n(mm)", dy: -6 * k}},
    series: [
      {
        kind: "bar",
        name: "강수량",
        axis: "right",
        fill: "#969696",
        strokeWidth: 0.68 * k,
        values: [21, 28, 42, 78, 105, 134, 360, 289, 170, 58, 40, 23],
      },
      {
        kind: "line",
        name: "기온",
        axis: "left",
        strokeWidth: 2.25 * k,
        interpolation: "smooth",
        values: [-3, -1, 5, 12, 17, 22, 25, 26, 21, 14, 7, 0],
      },
    ],
    grid: "left",
    categoryGap: 5 * k,
    categoryTitle: {text: "(월)", dx: 20 * k},
  };
}
export function makeDemographic(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    name: "연령대별 인구와 성비",
    x: cx - 164 * k,
    y: cy + 72 * k,
    width: 328 * k,
    height: 190 * k,
    fontSize: 14 * k,
    strokeWidth: k,
    categorySize: 12 * k,
    categoryLeading: 12 * k,
    categories: Array.from({length: 11}, (_, i) => (i === 10 ? "100세\n이상" : 10 * i + "~\n" + (10 * i + 9))),
    left: {max: 30, step: 5, title: {text: "(천 명)"}},
    right: {max: 160, step: 20},
    series: [
      {kind: "bar", name: "인구", fill: "#808080", strokeWidth: 0, values: [13, 16, 19, 16, 22, 25, 21, 13, 7, 2, 0.4]},
      {
        kind: "line",
        name: "성비",
        axis: "right",
        strokeWidth: 2 * k,
        values: [103, 105, 119, 114, 107, 105, 98, 89, 68, 37, 19],
      },
    ],
    barWidth: 12 * k,
    legend: {x: 257 * k, y: -184 * k, padding: 4 * k, fontSize: 12 * k, swatchWidth: 11 * k, swatchHeight: 6 * k},
  };
}

export function makeComposition(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    name: "연령층별 구성비와 지표",
    x: cx - 126 * k,
    y: cy + 49 * k,
    width: 252 * k,
    height: 180 * k,
    fontSize: 16 * k,
    strokeWidth: k,
    categories: ["(가)", "(나)", "(다)"],
    left: {max: 100, step: 20, title: {text: "(%)"}},
    series: [
      {kind: "bar", name: "유소년층", fill: "#999999", values: [9, 18, 13]},
      {kind: "bar", name: "청장년층", fill: "#dedede", values: [54, 66, 61]},
      {kind: "bar", name: "노년층", fill: "#ffffff", values: [37, 16, 26]},
      {kind: "point", name: "주택 중 아파트 비율", values: [16, 68, 50], radius: 3.7 * k},
    ],
    stacked: true,
    barWidth: 34 * k,
    grid: "left",
    categoryTicks: "between",
    legend: {
      x: -17 * k,
      y: 34 * k,
      columns: 3,
      padding: 6 * k,
      fontSize: 15 * k,
      swatchWidth: 13 * k,
      swatchHeight: 13 * k,
      gap: 4 * k,
    },
  };
}
