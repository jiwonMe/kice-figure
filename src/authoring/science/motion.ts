import { t as tr } from "../../i18n/index.js";
import {defineTool} from "../model.js";
import {choice, ensure, flag, numberField, optional, rows} from "../fields.js";
import {tickPositions, windowSize, caption, yTick} from "../measure.js";
import {label, plot} from "../plot.js";
import type {SignalKnot} from "../../charts/signal-types.js";

export const motion = defineTool({
  id: "motion",
  title: "시간에 따른 운동 그래프",
  subject: "science",
  topic: "물리학",
  description:
    "시간과 관측값을 직선으로 잇습니다. 함께 그린 같은 물리량은 같은 축척으로 비교합니다. 면적과 기울기 값은 쓰지 않습니다.",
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
    shared: flag("같은 물리량끼리 축 맞춤", true),
    ceiling: optional(numberField("조절할 세로축 최댓값 · 0은 자동", 0, 0, 10000)),
  },
  draw({quantity, data, guides, values, dots, shared, ceiling}, peers) {
    ensure(
      data.every(([t], i) => t >= 0 && t <= 10000 && (!i || t > data[i - 1][0])),
      tr('시간은 0~10,000초 범위에서 증가하는 순서로 입력하세요.'),
    );
    const times = data.map((q) => q[0]),
      ys = data.map((q) => q[1]);
    const group = shared ? peers.filter((q) => q.shared && q.quantity === quantity) : [];
    const domain = group.length > 1 ? group.flatMap((q) => q.data) : data;
    const xs = domain.map((q) => q[0]),
      levels = domain.map((q) => q[1]);
    // A rescaled axis would keep the highest point pinned while dragging it.
    // Size an adjustable plot for the whole range, including one-unit labels.
    const high = Math.max(ceiling, ...group.map((q) => q.ceiling));
    const auto = windowSize(xs, levels);
    const {maxX} = auto;
    const low = Math.min(0, ...levels);
    const span = Math.max(high, ...levels) - low;
    const minY = high && low < 0 ? low - 0.09 * span : auto.minY;
    const maxY = high ? low + 1.09 * span : auto.maxY;
    const w = high ? 337 : auto.w,
      h = high ? 315 : auto.h;
    const ux = w / maxX,
      uy = h / (maxY - minY);
    ensure(
      data.every((pair) => pair.every((n) => !n || Math.abs(n) >= 0.00001)),
      tr('눈금을 읽을 수 있도록 시간이나 측정값 단위를 바꿔 주세요.'),
    );
    const labels = {velocity: "속도(m/s)", position: "위치(m)", acceleration: "가속도(m/s²)"};
    const tx = tickPositions(xs, ux, true),
      ty = tickPositions(levels, uy);
    const first = new Set<number>();
    const knots: SignalKnot[] = data.map(([x, y]) => {
      const seen = first.has(y);
      first.add(y);
      const line = {strokeWidth: 1, dash: [4.2, 3.3], fromAxis: true};
      return {
        x,
        y,
        ...(dots && {dot: 3.4}),
        ...(guides && x && y
          ? {
              ...((!values || tx.ticks.includes(x)) && {xGuide: line}),
              ...(!seen && (!values || ty.ticks.includes(y)) && {yGuide: line}),
            }
          : {}),
      };
    });
    const xTicks = tx.ticks.map((at) => {
      const i = times.findIndex((t) => t >= at);
      const v =
        i < 0
          ? 1
          : times[i] === at || i === 0
            ? ys[i] || ys[i - 1] || ys[i + 1] || 0
            : ys[i - 1] + ((at - times[i - 1]) * (ys[i] - ys[i - 1])) / (times[i] - times[i - 1]);
      return {at, label: label(caption(at), 0, v < 0 ? -14 : 15)};
    });
    const yTitle = labels[quantity];
    const frame = plot(
      yTitle.split("(")[0] + "와 시간",
      {max: maxX, ticks: values ? xTicks : [], title: label("시간(s)", 10, 16)},
      {min: minY, max: maxY, ticks: values ? ty.ticks.map(yTick) : [], title: label(yTitle, 0, -17)},
      [{id: quantity, kind: "curve", knots, strokeWidth: 2.25}],
      {},
      w,
      h,
    );
    return {
      ...frame,
      checks: [
        data.length + "개 좌표 · 시간순 확인",
        yTitle + " · 시간(s)",
        ...(group.length > 1 ? [group.length + "개 그림의 두 축 통일"] : []),
      ],
      warnings:
        values && (tx.thinned || ty.thinned) ? ["가까운 축 눈금 일부를 생략했습니다. 측정값은 모두 유지됩니다."] : [],
    };
  },
});
