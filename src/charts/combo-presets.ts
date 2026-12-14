import type {ComboChartMark as Chart} from "./combo-types.js";

export function makeAnnual(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    x: cx - 144 * k,
    y: cy + 80 * k,
    width: 274 * k,
    height: 185 * k,
    fontSize: 15 * k,
    strokeWidth: k,
    categories: ["1990", "1995", "2000", "2005", "2010", "2015", "2020", "2023"],
    categoryAxis: {spacing: "numeric", every: 2, grid: "center"},
    inset: 0,
    grid: "left",
    categoryTicks: "center",
    categoryTitle: {text: "(년)", dx: 24 * k},
    left: {max: 200, step: 50},
    series: [
      {name: "(가)", kind: "line", values: [42, 73, 100, 140, 158, 175, 185, 190], label: {text: "(가)", dx: 18 * k}},
      {
        name: "(나)",
        kind: "line",
        values: [130, 117, 100, 89, 85, 71, 68, 62],
        dash: [5 * k, 2 * k],
        label: {text: "(나)", dx: 18 * k},
      },
    ],
  };
}
export function makeGrouped(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    x: cx - 148 * k,
    y: cy + 58 * k,
    width: 296 * k,
    height: 162 * k,
    fontSize: 15 * k,
    strokeWidth: k,
    categories: ["남", "여", "남", "여", "남", "여"],
    categoryAxis: {groups: {span: 2, spread: 0.76, labels: ["(가)", "(나)", "(다)"], gap: 9 * k}},
    left: {max: 100, step: 20, title: {text: "(%)", dx: -5 * k}},
    stacked: true,
    grid: "left",
    barWidth: 24 * k,
    series: [
      {name: "A", kind: "bar", values: [30, 26, 16, 15, 45, 31], fill: "#777777"},
      {name: "B", kind: "bar", values: [15, 19, 24, 36, 6, 12], fill: "#cfcfcf"},
      {name: "C", kind: "bar", values: [20, 7, 18, 11, 32, 24], fill: "#ffffff"},
    ],
    legend: {x: 53 * k, y: 39 * k, width: 190 * k, columns: 3, swatchWidth: 17 * k, padding: 5 * k},
  };
}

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

export function makeMonthly(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    name: "월별 기온 비교",
    x: cx - 140 * k,
    y: cy + 102 * k,
    width: 280 * k,
    height: 196 * k,
    fontSize: 15 * k,
    strokeWidth: k,
    categories: Array.from({length: 12}, (_, i) => String(i + 1)),
    categoryTicks: "center",
    left: {min: 10, max: 30, step: 5, title: {text: "(℃)", dx: 5 * k}},
    title: {text: "〈월평균 기온〉", dy: 1 * k},
    categoryTitle: {text: "(월)", dx: 5 * k},
    series: [
      {
        kind: "line",
        name: "(가)",
        values: [27, 27.2, 27, 26.3, 25.2, 24.4, 23.7, 23.6, 24.2, 25.2, 26, 26.5],
        dash: [5 * k, 2 * k],
        strokeWidth: 1.55 * k,
        marker: "circle",
        radius: 3 * k,
        labelAt: 4.5,
        label: {text: "(가)", leader: true, dx: 39 * k, dy: -18 * k, haloWidth: 2 * k},
      },
      {
        kind: "line",
        name: "(나)",
        values: [22.8, 23.4, 23, 21, 19.2, 17.8, 17.4, 16.5, 16.7, 17.6, 19, 20.8],
        strokeWidth: 1.5 * k,
        marker: "triangle",
        fill: "#e4e4e4",
        radius: 3.7 * k,
        labelAt: 5.5,
        label: {text: "(나)", leader: true, dx: 38 * k, dy: -21 * k, haloWidth: 2 * k},
      },
      {
        kind: "line",
        name: "(다)",
        values: [25, 23.8, 22, 18, 15, 12.1, 11.2, 13.2, 15, 17.9, 20.7, 23.4],
        strokeWidth: 1.5 * k,
        marker: "circle",
        fill: "#fff",
        radius: 3.3 * k,
        labelAt: 6.5,
        label: {text: "(다)", leader: true, dx: 44 * k, dy: 4 * k, haloWidth: 2 * k},
      },
    ],
  };
}
export function makeClimateDelta(cx: number, cy: number, k = 1): Chart {
  return {
    type: "comboChart",
    name: "기온·강수량 차이",
    x: cx - 127 * k,
    y: cy + 68 * k,
    width: 246 * k,
    height: 184 * k,
    fontSize: 15 * k,
    strokeWidth: k,
    categories: ["A", "B", "C"],
    left: {min: -20, max: 20, step: 10, title: {text: "(℃)"}},
    right: {min: -300, max: 300, step: 150, title: {text: "(mm)"}},
    zeroLine: "center",
    grid: "left",
    categoryAxis: {grid: "between", gridDash: []},
    barGap: 2 * k,
    series: [
      {
        name: "1월 기온 차이",
        kind: "point",
        values: [1, 2, -15],
        alignBar: 2,
        fill: "white",
        strokeWidth: k,
        radius: 3.7 * k,
      },
      {name: "7월 기온 차이", kind: "point", values: [1.5, -3, 1.3], alignBar: 3, radius: 3.8 * k},
      {name: "1월 강수량 차이", kind: "bar", axis: "right", values: [-230, 203, -195], fill: "#e5e5e5"},
      {name: "7월 강수량 차이", kind: "bar", axis: "right", values: [15, -155, -30], fill: "#999999"},
    ],
    legend: {
      x: 0,
      y: 30 * k,
      width: 246 * k,
      columns: 2,
      padding: 5 * k,
      fontSize: 13 * k,
      swatchWidth: 12 * k,
      swatchHeight: 9 * k,
    },
  };
}
