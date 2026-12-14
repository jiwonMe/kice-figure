import type {ComboChartMark} from "./combo-types.js";
import type {ColumnChartMark} from "./column-types.js";
import {arrangePanels} from "../workspace/chart-panels.js";

export function rainPanels(x: number, y: number, k = 1) {
  const charts = [
    [11.2, 100.7, 71.8],
    [149.7, 0.1, 119.2],
  ].map(
    (values, j): ColumnChartMark => ({
      type: "columnChart",
      name: j ? "7월 강수량" : "1월 강수량",
      x: 0,
      y: 0,
      width: 134 * k,
      height: 218 * k,
      max: 160,
      fontSize: 16 * k,
      strokeWidth: 1.08 * k,
      valueSize: 15.5 * k,
      showValues: true,
      barWidth: 27 * k,
      title: {text: j ? "〈7월 강수량〉" : "〈1월 강수량〉", dy: -26 * k},
      frame: "open",
      grid: true,
      gridDash: [4 * k, 2.45 * k],
      gridWidth: 0.78 * k,
      gridStroke: "#555555",
      ticks: [0, 50, 100, 150].map((at) => ({at, label: {text: String(at)}})),
      tickLength: 4 * k,
      valueTitle: {text: "(mm)", dx: -16 * k, dy: -9 * k, fontSize: 14.5 * k},
      series: [{id: "강수량"}],
      groups: values.map((value, i) => ({
        at: [0.194, 0.5, 0.806][i],
        label: {text: ["(가)", "(나)", "(다)"][i], dy: 16 * k, fontSize: 17 * k},
        values: [{value, fill: ["#ffffff", "#cccccc", "#808080"][i]}],
      })),
    }),
  );
  return arrangePanels(charts, 2, 14 * k, {x, y});
}

export function siteClimates(x: number, y: number, k = 1) {
  k *= 0.925;
  const data = [
    [
      [26, 25],
      [390, 155],
    ],
    [
      [27, 27],
      [25, 160],
    ],
    [
      [26, 24],
      [280, 18],
    ],
    [
      [17, 11],
      [0, 16],
    ],
  ];
  const charts = data.map(([temp, rain], j): ComboChartMark => {
    const text = "(" + "가나다라"[j] + ")";
    return {
      type: "comboChart",
      name: text + " 기온과 강수량",
      x: 0,
      y: 0,
      width: 113 * k,
      height: 114 * k,
      fontSize: 13 * k,
      strokeWidth: 0.86 * k,
      title: {text, fontSize: 17 * k, dy: 4 * k},
      categorySize: 13.8 * k,
      categoryGap: 3 * k,
      left: {max: 40, step: 10, title: {text: "(℃)", dy: 4 * k}},
      right: {max: 500, step: 100, title: {text: "(mm)", dy: 4 * k}},
      categories: ["1", "7"],
      categoryTitle: {text: "(월)", dx: -17 * k, fontSize: 11.2 * k},
      barWidth: 20 * k,
      series: [
        {name: "평균 기온", kind: "point", values: temp, radius: 3.6 * k, strokeWidth: 0.9 * k, fill: "white"},
        {name: "강수량", kind: "bar", axis: "right", values: rain, fill: "#b3b3b3"},
      ],
    };
  });
  const group = arrangePanels(charts, 2, 11 * k, {x, y: y - 12 * k});
  // The third chart owns the shared, independently draggable legend.
  const q = group.marks[2] as ComboChartMark;
  q.legend = {columns: 2, x: 41 * k, y: 24 * k, fontSize: 12 * k, swatchWidth: 13 * k, padding: 3 * k, width: 155 * k};
  return group;
}
