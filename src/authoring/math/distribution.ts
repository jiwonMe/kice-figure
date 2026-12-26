import { t as tr } from "../../i18n/index.js";
import type {TableCell} from "../../charts/table-types.js";
import type {SignalKnot, SignalPlotMark} from "../../charts/signal-types.js";
import {normalRows, probabilityTable} from "../../probability/distribution.js";
import {label} from "../plot.js";
import {choice, ensure, flag, integer, names, numbers, optional, shortText} from "../fields.js";
import {clean, defineTool} from "../model.js";

const density = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
function bell(from: number, to: number, printed: number[]): SignalKnot[] {
  const n = Math.ceil((to - from) / 0.32);
  const xs = Array.from({length: n + 1}, (_, i) => clean(from + ((to - from) * i) / n));
  for (const z of printed) if (from < z && z < to && !xs.includes(z)) xs.push(z);
  xs.sort((a, b) => a - b);
  return xs.map((x, i) => {
    const y = density(x);
    const handle = (t: number) => ({x: (t - x) / 3, y: (-x * y * (t - x)) / 3});
    return {
      x,
      y,
      smooth: true,
      ...(i && {in: handle(xs[i - 1])}),
      ...(i < xs.length - 1 && {out: handle(xs[i + 1])}),
      ...(printed.includes(x) && {xGuide: {dash: x === 0 ? [4, 3] : [256, 1], strokeWidth: 1.1}}),
    };
  });
}

export const normal = defineTool({
  id: "normal",
  title: "표준정규분포표와 곡선",
  topic: "확률과 통계",
  subject: "math",
  description:
    "표에는 지정한 z별로 0에서 z까지의 확률만 계산합니다. 별도로 주어진 음영 구간의 확률은 쓰지 않습니다. 표 없는 곡선은 z 목록을 비워도 됩니다.",
  match: /표준정규|정규분포표|정규분포곡선|정규확률|z점수|normaldistribution/,
  example: "표준정규분포곡선에서 −1부터 1.5까지에 음영을 넣는다. z=0.5, 1, 1.5, 2, 2.5의 표준정규분포표를 곁들인다.",
  fields: {
    show: choice("구성", {table: "분포표", curve: "곡선", both: "곡선과 표"}, "table"),
    z: optional(numbers("표에 넣을 z", [], 0, 16)),
    digits: optional(integer("확률 소수 자릿수", 4, 2, 6)),
    interval: optional(numbers("음영 시작과 끝 · z", [], 0, 2)),
  },
  scenario: {show: "both", z: [0.5, 1, 1.5, 2, 2.5], interval: [-1, 1.5]},
  draw({show, z, digits, interval}) {
    const graph = show !== "table",
      table = show !== "curve";
    ensure(!table || z.length, tr('표에 넣을 z값을 지정하세요.'));
    ensure(
      !table || z.every((x, i) => x >= 0 && x <= 8 && clean(x) === x && (!i || x > z[i - 1])),
      tr('표의 z값은 0~8 사이에서 소수 여섯째 자리까지 오름차순으로 입력하세요.'),
    );
    ensure(!interval.length || graph, tr('음영 구간을 지정하려면 곡선을 켜세요.'));
    ensure(
      !interval.length ||
        (interval.length === 2 &&
          interval[0] < interval[1] &&
          interval.every((x) => Math.abs(x) <= 3.2 && clean(x) === x)),
      tr('음영 시작과 끝은 −3.2~3.2 안의 서로 다른 두 값으로 입력하세요.'),
    );
    const checks: string[] = [],
      marks = [];
    const height = Math.max(table ? 30 * (z.length + 1) : 0, graph ? 185 : 0);
    let width = 0;
    if (graph) {
      const [a, b] = interval;
      const printed = [...new Set([0, ...interval])].sort((a, b) => a - b);
      const ticks = printed.map((at) => ({at, label: label(String(at).replace("-", "−"), 0, 16), length: 0}));
      const gap = printed.reduce(
        (min, x, i) =>
          !i ? min : Math.min(min, (x - printed[i - 1]) / ((String(x).length + String(printed[i - 1]).length) * 5 + 6)),
        Infinity,
      );
      const unitX = Math.max(53, 1 / gap);
      ensure(unitX < 105, tr('음영 경계와 평균의 눈금이 겹칩니다. 두 눈금의 간격을 넓히세요.'));
      const m: SignalPlotMark = {
        type: "signalPlot",
        name: "표준정규분포곡선",
        x: clean(3.68 * unitX),
        y: (height + 185) / 2 - 35,
        xAxis: {min: -3.62, max: 3.83, unit: unitX, headSize: 9, ticks, title: label("*z*", 1, 16)},
        yAxis: {max: 0.442, unit: 345, hidden: true},
        fontSize: 18,
        strokeWidth: 1.18,
        series: [],
      };
      // A single analytic derivative supplies both handles even at the exact
      // shade cutoffs. The print outline and its shaded copy agree at each knot.
      const segments = interval.length ? [-3.44, a, b, 3.44] : [-3.44, 3.44];
      for (const [i, x] of segments.slice(0, -1).entries()) {
        const knots = bell(x, segments[i + 1], printed);
        if (i) delete knots[0].xGuide;
        m.series.push({
          id: "density" + i,
          kind: "curve",
          knots,
          strokeWidth: 1.9,
          ...(i === 1 && {fill: "#d6d6d6", baseline: 0}),
        });
      }
      marks.push(m);
      width = clean(7.68 * unitX);
      checks.push(interval.length ? "밀도 곡선과 음영 경계 일치" : "표준정규분포곡선");
    }
    if (table) {
      const t = probabilityTable("normalTable", 0, 0, 1);
      const decimals = Math.max(1, ...z.map((v) => String(v).split(".")[1]?.length ?? 0));
      t.rows = normalRows(
        z.map((v) => v.toFixed(decimals)),
        digits,
      );
      t.x = width + (graph ? 27 : 0);
      t.y = (height - 30 * (z.length + 1)) / 2;
      t.rowHeight = 30;
      const a = Math.max(55, 38 + decimals * 11);
      t.columns = [{width: a}, {width: 151}];
      width = t.x + a + 151;
      marks.push(t);
      checks.push(z.length + "개 구간 확률 · 소수 " + digits + "자리 반올림");
    }
    return {width, height, marks, checks};
  },
});

function cell(raw: string) {
  const text = raw.replaceAll("−", "-").replace(/\s/g, "");
  const fraction = /^(-?\d{1,4})\/(\d{1,4})$/.exec(text);
  if (fraction) {
    ensure(+fraction[2] > 0, tr('분모에 0을 쓸 수 없습니다.'));
    return {
      cell: {fraction: [fraction[1], fraction[2]]} as TableCell,
      number: +fraction[1] / +fraction[2],
      width: Math.max(54, Math.max(fraction[1].length, fraction[2].length) * 12 + 20),
    };
  }
  if (text === "?" || !text) return {cell: "", width: 56};
  ensure(
    /^-?(?:\d+(?:\.\d+)?|(?:\d+)?[a-zA-Z](?:\^\d)?)(?:[+-](?:\d+|\d*[a-zA-Z]))?$/.test(text),
    tr('정수, 소수, 분수(1/3), 기호(a, 2k, 1−p) 또는 빈칸(?)을 입력하세요.'),
  );
  const n = Number(text);
  ensure(Number.isFinite(n) || /[a-z]/i.test(text), tr('수로만 된 식은 값을 계산해 입력하세요.'));
  return {
    cell: "$" + text + "$",
    number: Number.isFinite(n) ? n : undefined,
    width: Math.max(54, text.length * 11 + 21),
  };
}
export const discrete = defineTool({
  id: "discrete",
  title: "이산확률분포표",
  topic: "확률과 통계",
  subject: "math",
  description:
    "확률변수의 값과 확률을 같은 순서로 넣습니다. 분수는 1/3처럼, 기호는 a, 2k처럼 쓰며 물음표는 값을 보이지 않는 빈칸입니다.",
  match: /이산확률|확률분포표|확률변수.{0,16}(?:표|확률분포|분포)|확률질량함수/,
  example: "확률변수 X가 −1, 0, 1, 2일 때의 확률은 차례로 1/6, a, 1/3, 1/4이다. 합계까지 표로 그려 줘.",
  fields: {
    symbol: optional(shortText("확률변수", "X", 1, 1)),
    outcomes: names("확률변수의 값", ["-1", "0", "1", "2"], 2, 12, 10),
    probabilities: names("대응하는 확률", ["1/6", "a", "1/3", "1/4"], 2, 12, 10),
    total: flag("합계 열 표시", true),
  },
  draw({symbol, outcomes, probabilities, total}) {
    ensure(/^[a-z]$/i.test(symbol), tr('확률변수는 영문 한 글자로 적으세요.'));
    ensure(probabilities.length === outcomes.length, tr('값과 확률의 개수를 맞춰 주세요.'));
    const top = outcomes.map(cell),
      bottom = probabilities.map(cell);
    const present = top.filter((v) => v.cell !== "").map((v) => v.number ?? v.cell);
    ensure(new Set(present).size === present.length, tr('각 확률변수의 값은 한 번만 입력하세요.'));
    const all = bottom.every((v) => v.number !== undefined);
    const sum = bottom.reduce((v, t) => v + (t.number ?? 0), 0);
    ensure(
      bottom.every((v) => (v.number ?? 0) >= 0) && sum <= 1.0000001 && (!all || Math.abs(sum - 1) < 1e-7),
      tr('각 확률은 0 이상이고 전체 확률의 합은 1이어야 합니다.'),
    );
    const t = probabilityTable("distributionTable", 0, 0, 1);
    const sizes = [106, ...top.map((item, i) => Math.max(item.width, bottom[i].width)), ...(total ? [66] : [])];
    const height = (items: typeof top) => (items.some((t) => typeof t.cell === "object") ? 57 : 38);
    const s = symbol.toUpperCase();
    t.x = 0;
    t.y = 0;
    t.columns = sizes.map((width) => ({width}));
    t.rows = [
      {
        height: height(top),
        cells: ["$" + s + "$", ...top.map((q) => q.cell), ...(total ? [{text: "합계", font: "kice:serif"}] : [])],
      },
      {
        height: height(bottom),
        cells: [
          "$\\mathrm{P}(" + s + "=" + s.toLowerCase() + ")$",
          ...bottom.map((q) => q.cell),
          ...(total ? ["1"] : []),
        ],
      },
    ];
    return {
      marks: [t],
      width: sizes.reduce((v, n) => v + n),
      height: height(top) + height(bottom),
      checks: [
        outcomes.length + "개 값과 확률 대응",
        all ? "확률 합 1 확인" : "기호·빈칸이 있어 수치로 주어진 확률만 확인",
      ],
    };
  },
});
