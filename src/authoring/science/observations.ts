import { t as tr } from "../../i18n/index.js";
import {signalKeys, withSignalLegend} from "../../charts/signal-legend.js";
import type {SampleTrace, SignalKnot} from "../../charts/signal-types.js";
import {printLabelWidth} from "../../print/typography.js";
import {address, readAddress} from "../../workspace/sheet.js";
import {choice, ensure, flag, names, numberField, optional, rows, shortText} from "../fields.js";
import {caption, tickPositions, yTick} from "../measure.js";
import {clean, defineTool, type Panel} from "../model.js";
import {label, plot} from "../plot.js";
import {gridTable} from "../table.js";

const sample = [
  [0, 80, 72],
  [2, 65, 66],
  [4, 53, 61],
  [6, 45, 57],
  [8, 39, 53],
  [10, 35, 50],
];
const alpha = "ABC";
const codes = "㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭";
export function tableMasks(raw: string, data: number[][]) {
  const keys = raw
    .trim()
    .toUpperCase()
    .split(/[,\s;，]+/)
    .filter(Boolean);
  ensure(keys.length <= codes.length, tr('한 표에서 가릴 수 있는 칸은 14개입니다.'));
  const set = new Map<string, string>();
  for (const k of keys) {
    const pos = readAddress(k);
    ensure(pos && data[pos.row]?.[pos.col] !== undefined, tr('원자료에 없는 칸입니다. {0} 주소를 확인하세요.', k));
    if (!set.has(k)) set.set(k, codes[set.size]);
  }
  return set;
}
// Fixed user limits prevent a dragged point from pulling the axis with it.
// When either bound is automatic, use a readable multiple of the data span.
export function observationScale(ys: number[], low = 0, high = 0) {
  const bottom = Math.min(...ys, 0),
    top = Math.max(...ys, 0);
  ensure(low <= 0 && high >= 0, tr('측정값 비교의 세로축에는 0이 포함되어야 합니다.'));
  ensure(
    (!low || low <= bottom) && (!high || high >= top),
    tr('측정값이 세로축을 벗어납니다. 경계를 0으로 설정하면 자동으로 맞춥니다.'),
  );
  const span = (high || top) - (low || bottom) || 1;
  const base = 10 ** Math.floor(Math.log10(span / 5));
  const step = clean(base * ([1, 2, 2.5, 5, 10].find((n) => n * base >= span / 5) ?? 10));
  ensure(step > 0, tr('측정값의 단위를 조정하세요.'));
  const min = low || clean(Math.floor(bottom / step) * step);
  const max = high || clean(Math.ceil(top / step) * step) || (min === 0 ? step * 5 : 0);
  const ticks = [];
  for (let n = Math.ceil(min / step); n <= Math.floor(max / step); n++) if (n) ticks.push(clean(n * step));
  return {min, max, step, ticks};
}

function beside(table: Panel, chart: Panel, stack: boolean): Panel {
  const width = stack ? Math.max(table.width, chart.width) : table.width + 35 + chart.width;
  const height = stack ? table.height + 24 + chart.height : Math.max(table.height, chart.height);
  const [t] = table.marks,
    [g] = chart.marks;
  ensure(t.type === "table" && g.type === "signalPlot", tr('표와 그래프 배치를 확인하세요.'));
  t.x += stack ? (width - table.width) / 2 : 0;
  t.y += stack ? 0 : (height - table.height) / 2;
  g.x += stack ? (width - chart.width) / 2 : width - chart.width;
  g.y += stack ? height - chart.height : (height - chart.height) / 2;
  return {...chart, width, height, marks: [t, g]};
}

export const observations = defineTool({
  id: "observations",
  title: "측정값 표와 그래프",
  subject: "science",
  topic: "실험 자료",
  description:
    "첫 열에 가로축 값, 다음 1~3열에 측정값을 넣습니다. 원자료의 셀 주소(B3 등)를 선택하면 표에만 ㉠부터 차례로 표시합니다. 세로축 경계 0은 자동입니다.",
  match:
    /측정값|측정자료|측정결과|실험(?:자료|결과|값).{0,20}(?:그래프|표)|(?:자료표|수치표|표)(?:와|랑|및|를|하고).{0,18}(?:그래프|산점도)|그래프와(?:데이터|자료)?표|냉각곡선|산점도|observations/,
  example:
    "시료 A, B의 0분부터 10분까지 2분 간격의 온도(℃)가 각각 80,65,53,45,39,35와 72,66,61,57,53,50이다. 측정값 표와 꺾은선그래프를 그리고 A의 4분 값을 ㉠으로 표시하라.",
  fields: {
    data: rows("측정 자료", sample, 2, 14, undefined, 4),
    horizontal: shortText("가로축과 단위", "시간(분)", 16, 1),
    vertical: shortText("세로축과 단위", "온도(℃)", 16, 1),
    series: optional(names("계열 이름", ["A", "B"], 0, 3, 8)),
    style: optional(choice("그래프 종류", {line: "꺾은선", dots: "산점도", step: "계단"}, "line")),
    layout: optional(
      choice("표와 그래프 배치", {side: "좌우로", top: "위아래로", graph: "그래프만", table: "표만"}, "side"),
    ),
    mask: optional(shortText("표에서 가릴 칸", "", 70)),
    low: optional({...numberField("세로축 하한", 0, -1e6, 0), hint: "0이면 자동"}),
    high: optional({...numberField("세로축 상한", 0, 0, 1e6), hint: "0이면 자동"}),
    values: optional(flag("눈금값 표시", true)),
  },
  scenario: {mask: "B3"},
  draw({data, horizontal, vertical, series, style, layout, mask, low, high, values}) {
    const count = data[0].length - 1;
    ensure(count >= 1 && count <= 3, tr('가로축 한 열과 측정값 1~3열을 붙여 넣으세요.'));
    const xs = data.map((row) => row[0]),
      ys = data.flatMap((row) => row.slice(1));
    ensure(
      data.flat().every((v) => clean(v) === v && caption(v).length <= 10),
      tr('표의 수는 소수점 이하 6자리, 부호를 포함하여 10자까지입니다. 단위를 바꿔 주세요.'),
    );
    if (style !== "dots" && layout !== "table")
      ensure(
        xs.every((x, i) => !i || x > xs[i - 1]),
        tr('꺾은선과 계단은 가로축이 증가해야 합니다. 순서가 자유로운 자료에는 산점도를 쓰세요.'),
      );
    const titles = Array.from({length: count}, (_, i) => series[i] || alpha[i]);
    ensure(new Set(titles).size === count, tr('계열 이름을 서로 다르게 지정하세요.'));
    const hidden = tableMasks(mask, data);
    const grid = data.map((r, i) => r.map((v, j) => hidden.get(address(i, j)) ?? caption(v)));
    const header = [horizontal, ...titles.map((s) => (count === 1 ? vertical : s + "\n" + vertical))];
    const stack = layout === "top";
    const table = stack
      ? gridTable(
          "측정 자료",
          header.map((name, j) => [name.replace("\n", " "), ...grid.map((r) => r[j])]),
          0,
          1,
        )
      : gridTable("측정 자료", [header, ...grid]);
    const checks = [
      "원자료 " + data.length + "행 · " + count + "계열",
      ...(hidden.size && layout !== "graph" ? ["표에서 " + hidden.size + "칸 가림"] : []),
    ];
    if (layout === "table") return {...table, checks};

    const {min, max, ticks} = observationScale(ys, low, high);
    const dx = Math.max(...xs, 0) - Math.min(...xs, 0) || 1;
    const dy = max - min;
    const minX = clean(Math.min(...xs, 0) - (Math.min(...xs) < 0 ? dx * 0.08 : 0));
    const maxX = clean(Math.max(...xs, 0) + dx * 0.18);
    const minY = clean(min - (min < 0 ? dy * 0.075 : 0)),
      maxY = clean(max + dy * 0.1);
    const width = stack ? 410 : 354,
      height = 244;
    const ux = width / (maxX - minX),
      uy = height / (maxY - minY);
    const {ticks: xTicks, thinned} = tickPositions(xs, ux, true);
    const seen = new Map<number, number[]>();
    let close = false;
    const traces: SampleTrace[] = titles.map((name, j) => {
      const knots: SignalKnot[] = [];
      for (const [i, r] of data.entries()) {
        const x = r[0],
          y = r[j + 1];
        const prev = seen.get(x) ?? [];
        const near = prev.some((q) => Math.abs(y - q) * uy <= 10);
        if (near) close = true;
        seen.set(x, [...prev, y]);
        if (i && style === "step") knots.push({x, y: data[i - 1][j + 1]});
        knots.push({x, y, dot: j === 0 ? 3.8 : near ? 6.8 : 4.45, ...(near ? {dotFill: "none"} : {})});
      }
      return {
        id: "sample" + j,
        kind: "curve",
        knots,
        marker: (["circle", "square", "triangle"] as const)[j],
        markerFill: j ? "white" : "black",
        markerWidth: 1.45,
        strokeWidth: 2,
        ...(style === "dots" ? {markersOnly: true} : j ? {dash: j === 1 ? [7, 4.7] : [9, 3.8, 2.5, 3.8]} : {}),
        name,
      };
    });
    const hw = printLabelWidth(horizontal, 18) / 2;
    const last = values ? xTicks.at(-1) : undefined;
    const dxTitle =
      last === undefined
        ? 0
        : Math.ceil(Math.max(0, hw + printLabelWidth(caption(last), 18) / 2 + 12 - (maxX - last) * ux));
    const graph = plot(
      vertical + "와 " + horizontal,
      {
        min: minX,
        max: maxX,
        title: label(horizontal, dxTitle, 22),
        ticks: values
          ? xTicks.map((x) => {
              const i = data.findIndex((r) => r[0] === x);
              const above = data[i].slice(1).some((y, j) => {
                if (y >= 0) return false;
                return Math.abs(y) * uy < 34 || (style === "step" && i > 0 && data[i - 1][j + 1] >= 0);
              });
              return {at: x, label: label(caption(x), 0, above ? -16 : 16)};
            })
          : [],
      },
      {min: minY, max: maxY, title: label(vertical, 0, -20), ticks: values ? ticks.map(yTick) : []},
      traces,
      values ? {} : {origin: undefined},
      width,
      height,
    );
    const mark = graph.marks[0];
    ensure(mark.type === "signalPlot", tr('자료 그래프를 확인하세요.'));
    const pad = Math.ceil(
      Math.max(0, printLabelWidth(vertical, 18) / 2 - 64, ...ticks.map((t) => printLabelWidth(caption(t), 18) - 50)),
    );
    mark.x += pad;
    graph.width += pad + Math.ceil(Math.max(0, dxTitle + hw - 55));
    if (count > 1) {
      mark.legend = withSignalLegend(mark, count).legend!;
      if (style === "dots") mark.legend.swatchWidth = 14;
      const key = signalKeys(mark)!;
      const right = mark.x + maxX * ux;
      const fits = right - key.width > mark.x + printLabelWidth(vertical, 18) / 2 + 18;
      const extra = fits ? 8 : Math.ceil(key.height + 3);
      graph.height += extra;
      graph.width = Math.max(graph.width, Math.ceil(key.width + 8));
      mark.y += extra;
      mark.legend.x = clean((fits ? right - key.width : (graph.width - key.width) / 2) - mark.x);
      mark.legend.y = clean(1 - mark.y);
    }
    graph.warnings = [
      ...(values && thinned ? ["가까운 가로축 눈금은 일부만 표기했습니다. 자료점은 모두 유지했습니다."] : []),
      ...(close ? ["가까운 점은 속이 빈 기호를 겹쳐 표시했습니다."] : []),
    ];
    graph.checks = [...checks, "측정점 " + data.length * count + "개 · 원자료 좌표 일치"];
    return layout === "graph" ? graph : beside(table, graph, stack);
  },
});
