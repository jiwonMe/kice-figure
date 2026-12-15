import {defineTool} from "../model.js";
import {choice, ensure, flag, rows} from "../fields.js";
import {label, tick, plot} from "../plot.js";
import type {SignalKnot} from "../../charts/signal-types.js";

export const motion = defineTool({
  id: "motion",
  title: "시간에 따른 운동 그래프",
  subject: "science",
  topic: "물리학",
  description:
    "측정 순서대로 시간과 속도 또는 위치를 입력합니다. 구간마다 직선으로 잇고 지정한 점만 표시합니다. 면적과 기울기의 값은 쓰지 않습니다.",
  match:
    /속도시간|위치시간|시간속도|시간위치|시간.{0,14}(?:속도|위치)|속도.{0,14}시간|가속도운동|속도그래프|위치그래프|등속운동/,
  example:
    "물체의 속도는 0초에 0, 2초에 4, 5초에 4, 8초에 −2 m/s이다. 각 점을 직선으로 이은 속도–시간 그래프를 그려 줘.",
  fields: {
    quantity: choice("세로축", {velocity: "속도(m/s)", position: "위치(m)", acceleration: "가속도(m/s²)"}, "velocity"),
    data: rows(
      "시간(s), 측정값",
      [
        [0, 0],
        [2, 4],
        [5, 4],
        [8, -2],
      ],
      2,
      20,
      2,
    ),
    guides: flag("변화 지점에 점선", true),
    values: flag("축에 수치 표시", true),
    dots: flag("측정점 표시", false),
  },
  draw({quantity, data, guides, values, dots}) {
    ensure(
      data.every(([t], i) => t >= 0 && t <= 10000 && (!i || t > data[i - 1][0])),
      "시간은 0~10,000초 범위에서 증가하는 순서로 입력하세요.",
    );
    const times = data.map((q) => q[0]),
      ys = data.map((q) => q[1]);
    const low = Math.min(0, ...ys),
      high = Math.max(0, ...ys),
      xmax = times.at(-1)!;
    const span = high - low || 1;
    ensure(span >= 1e-5 && xmax >= 1e-5, "눈금을 읽을 수 있도록 시간이나 측정값 단위를 바꿔 주세요.");
    const labels = {velocity: "속도(m/s)", position: "위치(m)", acceleration: "가속도(m/s²)"};
    const first = new Set<number>();
    const knots: SignalKnot[] = data.map(([x, y]) => {
      const seen = first.has(y);
      first.add(y);
      const line = {strokeWidth: 1, dash: [4.2, 3.3], fromAxis: true};
      return {x, y, ...(dots && {dot: 3.4}), ...(guides && x && y ? {xGuide: line, ...(!seen && {yGuide: line})} : {})};
    });
    const xs = times.filter((t) => t > 0);
    const xTicks = xs.map((t) => {
      const j = times.indexOf(t);
      const value = ys[j] || ys[j - 1] || ys[j + 1];
      return value < 0 ? {at: t, label: label(String(t), 0, -14)} : tick(t);
    });
    const levels = [...first].filter((y) => y !== 0).sort((a, b) => a - b);
    const crowded =
      [0, ...xs].some((x, i, a) => i > 0 && x - a[i - 1] < xmax * 0.093) ||
      [...first, 0].sort((a, b) => a - b).some((y, i, a) => i > 0 && y !== a[i - 1] && y - a[i - 1] < span * 0.132);
    const yTitle = labels[quantity];
    const frame = plot(
      yTitle.split("(")[0] + "와 시간",
      {max: xmax * 1.22, ticks: values ? xTicks : [], title: label("시간(s)", 10, 16)},
      {
        min: low < 0 ? low - span * 0.09 : 0,
        max: high + span * 0.19,
        ticks: values ? levels.map((y) => tick(y)) : [],
        title: label(yTitle, 0, -17),
      },
      [{id: quantity, kind: "curve", knots, strokeWidth: 2.25}],
      {},
      crowded ? 466 : 337,
      crowded ? 283 : 205,
    );
    return {
      ...frame,
      checks: [data.length + "개 좌표 · 시간순 확인", yTitle + " · 시간(s)"],
      warnings: values && crowded ? ["가까운 눈금의 글자가 겹치는지 확인하세요."] : [],
    };
  },
});
