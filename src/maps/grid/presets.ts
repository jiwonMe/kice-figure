import type {GridMapMark as Grid} from "./types.js";

export function makeGridMap(cx: number, cy: number, k = 1, empty = false): Grid {
  const u = (v: number) => +(k * v).toFixed(4);
  if (empty)
    return {
      type: "gridMap",
      name: "빈 격자 지도",
      x: cx - u(120),
      y: cy - u(120),
      rows: 5,
      columns: 5,
      cellWidth: u(48),
      panels: [{}],
      strokeWidth: u(1.3),
      fontSize: u(22),
    };
  return {
    type: "gridMap",
    name: "격자 지도 비교",
    x: cx - u(246),
    y: cy - u(87),
    rows: 4,
    columns: 4,
    cellWidth: u(36),
    gap: u(30),
    fontSize: u(19),
    strokeWidth: u(1.1),
    titleSize: u(18),
    titleGap: u(24),
    keySize: u(15.5),
    panels: [
      {
        title: "(가) 고도",
        unit: "(m)",
        values: [
          [24, 28, 31, 40],
          [23, 26, 28, 36],
          [17, 19, 25, 31],
          [15, 14, 16, 22],
        ],
      },
      {
        title: "(나) 토지 이용",
        fills: [["", "", "gray", "gray"], ["", "", "", "gray"], ["hatch"], ["hatch", "hatch"]],
        key: [
          {symbol: "gray", text: "산림"},
          {symbol: "hatch", text: "주거지"},
        ],
      },
      {
        title: "(다) 후보지",
        values: [
          ["", "A"],
          ["", "", "B"],
          ["", "C", "", "D"],
          ["", "", "E"],
        ],
        key: [{symbol: "target", text: "기준점"}],
      },
    ],
    targets: [{c: 2, r: 2}],
    scale: {text: "100 m", fontSize: u(15)},
  };
}
