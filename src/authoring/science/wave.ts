import { t } from "../../i18n/index.js";
import {arrangePlotLabels} from "../../charts/plot-label-layout.js";
import type {PeriodicTrace, SignalPlotMark} from "../../charts/signal-types.js";
import {waveGeometry} from "../../charts/signal-wave.js";
import {printLabelWidth} from "../../print/typography.js";
import {clean, defineTool} from "../model.js";
import {choice, ensure, flag, names, numberField, numbers, optional, shortText} from "../fields.js";
import {caption, ordered, tickPositions, yTick} from "../measure.js";
import {label, plot} from "../plot.js";

export const wave = defineTool({
  id: "wave",
  title: "파동의 변위와 위상",
  subject: "science",
  topic: "물리학",
  description:
    "가로축이 위치이면 파장, 시간이면 주기를 넣습니다. 마루 하나의 좌표로 위상을 정하고 실선 위에 관측점을 붙입니다. 점선은 오른쪽으로 이동한 양을 씁니다.",
  match: /파동|파장|진폭|주기와변위|변위.{0,8}(?:시간|위치)|위상차|횡파|정현파|파형|물결파/,
  example:
    "위치 0~10 m, 파장 4 m, 진폭 2 cm인 파동의 마루가 1 m에 있다. 1, 4, 7 m에 P, Q, R를 찍고 0.5 m 오른쪽으로 이동한 파형을 점선으로 겹쳐 줘.",
  fields: {
    axis: choice("가로축", {space: "위치(m)", time: "시간(s)"}, "space"),
    end: numberField("가로축 끝값", 10, 0.001, 10000),
    period: numberField("파장 또는 주기", 4, 0.001, 10000),
    amplitude: numberField("진폭", 2, 0.001, 10000),
    unit: optional(shortText("변위 단위", "cm", 5, 1)),
    crest: numberField("마루의 가로 좌표", 1, -10000, 10000),
    shift: optional(numberField("점선 이동량 · 0은 생략", 0, -10000, 10000)),
    points: optional(numbers("실선 위 관측점 좌표", [], 0, 8)),
    letters: optional(names("관측점 이름", [], 0, 8, 4)),
    ticks: optional(numbers("가로 눈금 · 비우면 자동", [], 0, 22)),
    values: flag("축에 수치 표시", true),
    guides: flag("관측점에 점선", true),
    shared: flag("같은 단위끼리 축 맞춤", true),
  },
  scenario: {shift: 0.5, points: [1, 4, 7], letters: ["P", "Q", "R"]},
  draw({axis, end, period, amplitude, unit, crest, shift, points, letters, ticks, values, guides, shared}, peers) {
    const group = shared ? peers.filter((q) => q.shared && q.axis === axis && q.unit === unit) : [];
    const right = Math.max(end, ...group.map((q) => q.end)),
      high = Math.max(amplitude, ...group.map((q) => q.amplitude));
    ensure(
      end / period >= 0.15 && right / period <= 8 && amplitude / high >= 0.09 && end / right >= 0.1,
      t('파형을 구별할 수 있도록 범위를 한 주기의 0.15~8배로 정하거나 축 맞춤을 꺼 주세요.'),
    );
    ensure(!letters.length || letters.length === points.length, t('관측점 이름을 비우거나 좌표 수와 맞춰 주세요.'));
    ensure(
      [...points, ...ticks].every((v) => v >= 0 && v <= end),
      t('관측점과 눈금은 가로축 범위 안에 놓아 주세요.'),
    );
    const w = Math.min(
      680,
      Math.max(415, Math.ceil(118 * Math.max(right / period, ...group.map((q) => right / q.period)))),
    );
    const ux = w / right,
      uy = 82 / high;
    ensure(
      points.every((p, i) => points.slice(i + 1).every((q) => Math.abs(p - q) * ux >= 10)),
      t('관측점이 겹칩니다. 좌표 간격을 넓혀 주세요.'),
    );
    const trace: PeriodicTrace = {
      id: "initial",
      kind: "wave",
      start: 0,
      end,
      period,
      amplitude,
      crest,
      strokeWidth: 2.15,
    };
    const traces = [trace];
    const hasShift = shift !== 0 && Math.abs(shift / period - Math.round(shift / period)) > 1e-6;
    if (hasShift) traces.push({...trace, id: "shifted", crest: crest + shift, dash: [6, 4], strokeWidth: 1.6});
    const fns = traces.map((s) => waveGeometry(s).value);
    if (points.length)
      trace.probes = points.map((p, i) => ({
        at: p / end,
        dot: 3.7,
        ...(letters[i] && {label: label(letters[i])}),
        ...(guides &&
          p > 0 &&
          Math.abs(fns[0](p)) * uy > 9 && {xGuide: {dash: [3.4, 3.4], strokeWidth: 1, fromAxis: true}}),
      }));
    const step = period / 2;
    const first = crest - Math.floor(crest / step) * step;
    const span = Array.from({length: 18}, (_, i) => clean(first + i * step)).filter((x) => x > 0 && x <= end);
    const tx = tickPositions(ticks.length ? ticks : span.length ? span : ordered([...points, end]), ux, true);
    const xTicks = tx.ticks.map((at) => {
      const half = printLabelWidth(caption(at), 18) / 2;
      let best = Infinity,
        dy = 15,
        dx = 0;
      for (const y of [15, -15, 21, -21])
        for (const x of [0, half + 3, -half - 3]) {
          let penalty = Math.abs(x) + Math.abs(y) * 0.66;
          if (at * ux + x - half < 4) penalty += 500;
          if (
            guides &&
            points.some((q) => Math.abs((at - q) * ux + x) < half + 3 && -fns[0](q) * uy * Math.sign(y) > 9)
          )
            penalty += 250;
          for (let i = -half - 3; i <= half + 3; i += 1.5) {
            const u = at + (x + i) / ux;
            if (u >= 0 && u <= end) for (const f of fns) if (Math.abs(-f(u) * uy - y) < 12) penalty += 100;
          }
          if (penalty < best) {
            best = penalty;
            dx = x;
            dy = y;
          }
        }
      return {at, label: label(caption(at), dx, dy)};
    });
    const height = high * 1.42,
      title = axis === "space" ? "위치(m)" : "시간(s)";
    const panel = plot(
      title.split("(")[0] + "에 따른 변위",
      {max: right + 42 / ux, title: label(title, 15, 16), ticks: values ? xTicks : []},
      {
        min: -height,
        max: height,
        title: label("변위(" + unit + ")", 0, -17),
        ticks: values ? [-amplitude, amplitude].map(yTick) : [],
      },
      traces,
      {},
      w + 42,
      2 * height * uy,
    );
    let m = panel.marks[0] as SignalPlotMark;
    if (!values) delete m.origin;
    if (letters.length) m = arrangePlotLabels(m);
    return {
      ...panel,
      marks: [m],
      checks: [
        axis === "space" ? "파장과 마루 위치 반영" : "주기와 마루 시각 반영",
        ...(points.length ? [points.length + "개 관측점 · 파형에 연결"] : []),
        ...(group.length > 1 ? [group.length + "개 그림의 두 축 통일"] : []),
      ],
      warnings: [
        ...(shift && !hasShift ? ["한 주기의 정수 배를 이동한 점선은 실선과 같아 생략했습니다."] : []),
        ...(values && ticks.length && tx.thinned ? ["간격이 좁은 눈금은 일부만 표기했습니다."] : []),
      ],
    };
  },
});
