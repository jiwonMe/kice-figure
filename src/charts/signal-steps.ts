import { t } from "../i18n/index.js";
import type {SignalPlotMark, StepTrace, StepInterval, SignalKnot} from "./signal-types.js";
import type {Path} from "../workspace/figure-path.js";
import {address, display, type Sheet} from "../workspace/sheet.js";

export function makeStepPlot(cx: number, cy: number, k = 1): SignalPlotMark {
  return {
    type: "signalPlot",
    x: cx - 143 * k,
    y: cy,
    fontSize: 21 * k,
    strokeWidth: 2.6 * k,
    xAxis: {unit: 72 * k, max: 4.63, title: {text: "*t*"}},
    yAxis: {min: -1.51, max: 2.61, unit: 46 * k, title: {text: "*F*"}},
    origin: {text: "0"},
    series: [
      {
        id: "F",
        kind: "steps",
        start: 0,
        intervals: [2, 1, -1, 0].map((value, j) => ({end: j + 1, value, tick: {text: "*t*_" + (j + 1)}})),
      },
    ],
  };
}

export function stepGeometry(s: StepTrace, axis = 0) {
  if (!s.intervals.length) throw Error("At least one interval is required");
  const knots: SignalKnot[] = [];
  const guide = {dash: s.guideDash ?? [4.5, 3], strokeWidth: s.guideWidth ?? 0.91};
  const intervals = s.intervals.map((item, i) => {
    const prev = s.intervals[i - 1],
      next = s.intervals[i + 1];
    const start = prev?.end ?? s.start,
      end = item.end,
      level = item.startValue ?? item.value;
    if (!(end > start)) throw RangeError(t('구간 끝값은 시작값보다 커야 합니다.'));
    const a: SignalKnot = {x: start, y: level},
      b: SignalKnot = {x: end, y: item.value};
    const mid = {x: (start + end) / 2, y: (level + item.value) / 2};
    const join = item.join ?? s.join ?? "axis";
    if (item.dashed) {
      b.breakBefore = true;
      b.breakDash = guide.dash;
      b.breakWidth = guide.strokeWidth;
    }
    if (prev && (prev.join ?? s.join ?? "axis") !== "solid") a.breakBefore = true;
    if (i === 0 && s.projectStart) a.xGuide = {...guide};
    if (item.project) (item.startValue !== undefined ? b : a).yGuide = {...guide};
    const to = next?.startValue ?? next?.value ?? axis;
    if (!next && join === "solid" && b.y !== axis) {
      knots.push(a, b, {x: end, y: axis});
    } else knots.push(a, b);
    return {i, item, start, end, a, b, mid, to, join};
  });
  for (const {i, b, to, join} of intervals) {
    if (join === "jump" && to !== b.y) b.xGuide = {...guide, to};
    if (join !== "axis") continue;
    // One dashed stroke covers both ends and the origin. Start at whichever
    // plateau is further from the axis to avoid overlapping dashed lines.
    const next = intervals[i + 1]?.a;
    const high = Math.max(axis, to, b.y),
      low = Math.min(axis, to, b.y);
    if (low === high) continue;
    const anchor = next && Math.abs(next.y - axis) > Math.abs(b.y - axis) ? next : b;
    anchor.xGuide = {...guide, to: anchor.y === high ? low : high};
  }
  return {intervals, knots};
}

export function splitStep(s: StepTrace, i: number) {
  const {item: q, mid} = stepGeometry(s).intervals[i];
  const intervals = [...s.intervals];
  const a: StepInterval = {end: mid.x, value: mid.y, join: "gap"};
  const b = {...q};
  if (q.dashed) a.dashed = true;
  if (q.startValue !== undefined) {
    a.startValue = q.startValue;
    b.startValue = mid.y;
  } else if (q.project) {
    a.project = true;
    delete b.project;
  }
  intervals.splice(i, 1, a, b);
  return {...s, intervals};
}
export function removeStep(s: StepTrace, i: number) {
  if (s.intervals.length === 1 || !s.intervals[i]) return s;
  const intervals = structuredClone(s.intervals);
  const [removed] = intervals.splice(i, 1);
  if (i > 0) {
    const q = intervals[i - 1];
    q.end = removed.end;
    if (removed.tick) q.tick = removed.tick;
    else delete q.tick;
    if (removed.join) q.join = removed.join;
    else delete q.join;
  }
  return {...s, intervals};
}
export function stepSheet(s: StepTrace, path: Path): Sheet {
  const rows = s.intervals.map((q, i) => [
    {value: i ? s.intervals[i - 1].end : s.start, locked: i > 0},
    {value: q.end},
    {value: q.value},
    {value: q.startValue},
    {value: q.tick?.text},
    {value: q.label?.text},
  ]);
  return {
    rows,
    headers: [t("시작"), t("끝"), t("높이"), t("시작 높이"), t("끝 눈금"), t("표기")],
    append: () => {
      const prev = stepGeometry(s).intervals.at(-1)!;
      return [
        [
          [...path, "intervals"],
          [...s.intervals, {end: 2 * prev.end - prev.start, value: prev.item.value}],
        ],
      ];
    },
    removeRow: (i) => (s.intervals.length === 1 ? [] : [[path, removeStep(s, i)]]),
    write({row, col}, matrix) {
      const next = structuredClone(s);
      matrix.forEach((line, j) =>
        line.forEach((raw, i) => {
          const y = row + j,
            x = col + i,
            where = address(y, x);
          if (x < 0 || x > 5 || y < 0 || y > next.intervals.length) throw Error(t('{0} 표 범위를 확인하세요.', where));
          if (x !== 0 && rows[y] && display(rows[y][x].value) === raw) return;
          if (!next.intervals[y]) next.intervals.push({end: NaN, value: NaN});
          const q = next.intervals[y];
          if (x === 4 || x === 5) {
            const k = x === 4 ? "tick" : "label";
            if (!raw) delete q[k];
            else q[k] = {...q[k], text: raw};
          } else if (x === 3 && !raw) delete q.startValue;
          else {
            const v = Number(raw);
            if (!raw.trim() || !Number.isFinite(v)) throw Error(t('{0} 숫자를 입력하세요.', where));
            if (x === 0) {
              if (y && v !== next.intervals[y - 1].end) throw Error(t('{0} 앞 구간의 끝을 수정하세요.', where));
              if (!y) next.start = v;
            } else q[x === 1 ? "end" : x === 2 ? "value" : "startValue"] = v;
          }
        }),
      );
      if (next.intervals.some((q) => !Number.isFinite(q.value) || !Number.isFinite(q.end)))
        throw Error(t('끝과 높이를 함께 입력하세요.'));
      stepGeometry(next);
      return [[path, next]];
    },
  };
}
