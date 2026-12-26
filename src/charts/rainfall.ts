import { t } from "../i18n/index.js";
import {niceStep} from "./numeric-axis.js";
import {signalAxes} from "./signal-scales.js";
import type {SignalPlotMark as Plot, SampleTrace} from "./signal-types.js";
import type {Path, Change} from "../workspace/figure-path.js";
import {address, type Sheet} from "../workspace/sheet.js";
import {readChartNumber} from "./chart-cells.js";

const precise = (n: number) => +n.toPrecision(12);
export function rainSeries(m: Plot) {
  return m.series.filter(
    (s): s is SampleTrace => s.kind === "curve" && !s.xScale && !s.yScale && s.knots.length === 12,
  );
}
export function monthlyRain(s: SampleTrace) {
  return s.knots.map((k, i) => precise(k.x - (s.knots[i - 1]?.x ?? 0)));
}

/** A cell edit and a multi-site paste follow the same path. Do not persist
 * separate monthly totals that would become stale after a canvas drag. */
export function rainfallSheet(m: Plot, base: Path, cumulative = false): Sheet {
  const sites = rainSeries(m);
  const grid = sites.map((s) => (cumulative ? s.knots.map((k) => k.x) : monthlyRain(s)));
  const headers = sites.flatMap((s) => [s.id + (cumulative ? " 누적(mm)" : " 강수량(mm)"), s.id + " 기온(℃)"]);
  const rows = Array.from({length: 12}, (_, j) =>
    sites.flatMap((s, i) => [{value: grid[i][j]}, {value: s.knots[j].y}]),
  );
  return {
    headers,
    rows,
    write({row, col}, matrix) {
      if (!matrix.length || !matrix[0].length || matrix.some((q) => q.length !== matrix[0].length))
        throw Error(t('빈 행 없이 열 수를 맞춰 주세요.'));
      let cells = matrix;
      if (row === 0 && col === 0) {
        const first = cells[0].map((v) => v.trim());
        const header = first[0] === "월" || first.every((v) => /기온|강수량|누적/.test(v));
        if (header) {
          if (first[0] === "월" && (first.length < 3 || first.length % 2 === 0))
            throw Error(t('월 다음에 각 지점의 강수량과 기온 두 열을 넣으세요.'));
          const order = first.slice(Number(first[0] === "월"));
          if (order.some((q, j) => (j % 2 === 0 ? /기온/.test(q) : /강수량|누적/.test(q))))
            throw Error(t('각 지점을 강수량, 기온 순서로 넣으세요.'));
          if (!cumulative && order.some((q) => q.includes("누적")))
            throw Error(t('누적 강수량 입력으로 전환한 후 붙여넣으세요.'));
          cells = cells.slice(1);
        }
        if (!cells.length) throw Error(t('제목 아래에 월별 관측값을 넣으세요.'));
        // Accept a left month column from a spreadsheet, but never silently
        // shift a partial series from another month into January.
        if (
          cells[0].length > 2 &&
          cells[0].length % 2 === 1 &&
          (first[0] === "월" ||
            cells[0].length === headers.length + 1 ||
            cells.every((q) => /^\s*\d+\s*월\s*$/.test(q[0])))
        ) {
          cells = cells.map((r, i) => {
            if (!/^\s*\d+\s*월?\s*$/.test(r[0]) || parseInt(r[0]) !== i + 1)
              throw Error(t('{0}월부터 차례대로 입력하세요.', i + 1));
            return r.slice(1);
          });
        }
      }
      if (row < 0 || row + cells.length > 12 || col < 0 || col + cells[0].length > headers.length)
        throw Error(t('지점마다 강수량과 기온 두 열씩, 1월부터 12월까지 입력하세요.'));
      const next = rows.map((line) => line.map((v) => v.value));
      const changed = new Set<number>();
      cells.forEach((line, j) =>
        line.forEach((text, k) => {
          const a = row + j,
            b = col + k;
          const value = readChartNumber(text, a, b);
          if (value == null || (b % 2 === 0 && value < 0))
            throw Error(t('{0}에 {1}을 입력하세요.', address(a, b), (b % 2 === 0 ? t('0 이상의 강수량') : t('기온'))));
          if (value === next[a][b]) return;
          next[a][b] = value;
          changed.add(b);
        }),
      );
      return sites.flatMap((s, i) => {
        const rain = changed.has(2 * i),
          temp = changed.has(2 * i + 1);
        if (!rain && !temp) return [];
        let total = 0;
        const knots = s.knots.map((k, j) => {
          const amount = next[j][2 * i];
          if (rain && (amount < 0 || (cumulative && amount < total)))
            throw Error(t('{0} {1}월의 강수량을 확인하세요. 누적 강수량은 줄어들 수 없습니다.', s.id, (j + 1)));
          if (rain) total = cumulative ? amount : precise(total + amount);
          if (!Number.isFinite(total)) throw Error(t('누적값이 너무 큽니다.'));
          return {...k, x: rain ? total : k.x, y: next[j][2 * i + 1]};
        });
        return [[[...base, "series", m.series.indexOf(s), "knots"], knots] as Change];
      });
    },
  };
}

export function makeRainPlot(cx: number, cy: number, k = 1): Plot {
  const w = 310 * k,
    h = 230 * k,
    fs = 13.8 * k,
    ux = w / 2000,
    uy = h / 40;
  const axis = {arrow: false, strokeWidth: 1.04 * k, tickWidth: 0.7 * k, tickLength: 4 * k};
  const examples = [
    [
      [26, 31, 65, 75, 109, 150, 321, 394, 158, 53, 50, 31],
      [-1, 1, 7, 13, 18, 22, 25, 26, 21, 15, 8, 1],
    ],
    [
      [42, 49, 72, 97, 119, 189, 305, 288, 190, 89, 67, 45],
      [3, 5, 9, 14, 18, 22, 26, 27, 23, 17, 12, 6],
    ],
  ];
  const series = examples.map(([rain, temp], i): SampleTrace => {
    let x = 0;
    return {
      id: i ? "나" : "가",
      kind: "curve",
      dot: 3.6 * k,
      stroke: i ? "#555555" : "#111111",
      strokeWidth: 1.65 * k,
      ...(i
        ? {
            marker: "triangle" as const,
            markerStroke: "#111111",
            markerFill: "white",
            markerWidth: 0.84 * k,
            dash: [5 * k, 2.6 * k],
          }
        : {}),
      knots: rain.map((mm, j) => ({
        x: (x += mm),
        y: temp[j],
        ...(j === 0 || j === 11
          ? {
              label: {
                text: j ? "12월" : "1월",
                dx: (j ? 28 : i ? 40 : 32) * k,
                dy: (j ? -11 : i ? 4 : 21) * k,
                leader: true,
              },
            }
          : {}),
      })),
      labelAt: i ? 0.847 : 0.465,
      label: {text: i ? "(나)" : "(가)", dx: (i ? 1 : -1) * 28 * k, dy: (i ? -11 : -15) * k, leader: true},
    };
  });
  return {
    type: "signalPlot",
    name: "월별 누적 강수량과 기온",
    dataView: "monthlyRain",
    x: cx - w / 2 + 5 * k,
    y: cy + h / 4,
    fontSize: fs,
    strokeWidth: 1.65 * k,
    xAxis: {
      ...axis,
      max: 2000,
      unit: ux,
      title: {text: "(mm)", dx: -3 * k, dy: 27 * k},
      ticks: [400, 800, 1200, 1600, 2000].map((at) => ({
        at,
        side: "positive",
        label: {text: at.toLocaleString("en-US"), dx: 0, dy: 11 * k},
      })),
    },
    yAxis: {
      ...axis,
      min: -10,
      max: 30,
      unit: uy,
      title: {text: "(℃)", dx: -10 * k, dy: -15 * k},
      ticks: [-10, -5, 0, 5, 10, 15, 20, 25, 30].map((at) => ({
        at,
        side: "positive",
        label: {text: String(at).replace("-", "−"), dx: -12 * k, dy: 0},
      })),
    },
    series,
    insets: [
      {
        x: 91 * k,
        y: -99 * k,
        width: 69 * k,
        height: 83 * k,
        xMin: 0,
        xMax: 115,
        yMin: -3,
        yMax: 7,
        strokeWidth: 1.22 * k,
        bend: -7 * k,
      },
    ],
  };
}

/** Rain cannot run backwards. Keep the neighbouring months fixed while
 * dragging a single cumulative value, including in a magnified window. */
export function monthLimits(m: Plot, s: SampleTrace, j: number) {
  if (m.dataView !== "monthlyRain" || s.xScale || s.yScale || s.knots.length !== 12) return;
  return {min: s.knots[j - 1]?.x ?? 0, max: s.knots[j + 1]?.x ?? Infinity};
}
export function moveMonth(m: Plot, s: SampleTrace, j: number, x: number) {
  const limit = monthLimits(m, s, j);
  return limit ? Math.min(limit.max, Math.max(limit.min, x)) : x;
}

export function duplicateRainSite(m: Plot) {
  const sites = rainSeries(m),
    last = sites.at(-1);
  if (!last) return m;
  const used = new Set(m.series.map((s) => s.id));
  const i = sites.length;
  const id =
    Array.from("가나다라마바사아자차카타파하").find((k) => !used.has(k)) ??
    Array.from({length: used.size + 1}, (_, n) => "S" + (n + 1)).find((id) => !used.has(id))!;
  const copy: SampleTrace = {
    ...structuredClone(last),
    id,
    marker: (["circle", "triangle", "square", "diamond"] as const)[i % 4],
    markerFill: i % 2 ? "white" : "#818181",
    markerStroke: "#111111",
    label: {...last.label, text: "(" + id + ")"},
  };
  return {...m, series: [...m.series, copy]};
}
export function expandRainAxes(m: Plot): Plot {
  const sites = rainSeries(m);
  if (!sites.length) return m;
  const points = sites.flatMap((s) => s.knots);
  const xMax = Math.max(...points.map((q) => q.x)),
    yMin = Math.min(...points.map((q) => q.y)),
    yMax = Math.max(...points.map((q) => q.y));
  const dimension = (a: Plot["xAxis"], lo: number, hi: number, h: boolean) => {
    const before = a.min ?? 0;
    if (lo >= before && hi <= a.max) return a;
    const step = niceStep(Math.max(a.max, hi) - Math.min(before, lo));
    const min = precise(step * Math.floor(Math.min(before, lo) / step)),
      max = precise(step * Math.ceil(Math.max(a.max, hi) / step));
    const fs = m.fontSize ?? 16;
    const unit = (a.unit * (a.max - before)) / (max - min);
    const ticks = Array.from({length: Math.round((max - min) / step) + 1}, (_, i) => precise(min + step * i))
      .filter((v) => !h || v !== 0)
      .map((at) => ({
        at,
        side: "positive" as const,
        label: {
          text: at.toLocaleString("en-US", {maximumFractionDigits: 6}).replace("-", "−"),
          dx: h ? 0 : -fs * 0.86,
          dy: h ? fs * 0.8 : 0,
        },
      }));
    return {...a, min, max, unit, ticks};
  };
  const xAxis = dimension(m.xAxis, 0, xMax, true),
    yAxis = dimension(m.yAxis, yMin, yMax, false);
  if (xAxis === m.xAxis && yAxis === m.yAxis) return m;
  // Preserve the rectangle's top left even when negative temperatures
  // require additional room below the crossing.
  const a = signalAxes(m).view(),
    b = signalAxes({...m, xAxis, yAxis}).view();
  const left = (p: Plot) => (p.xAxis.reverse ? p.xAxis.max : (p.xAxis.min ?? 0));
  const top = (p: Plot) => (p.yAxis.reverse ? (p.yAxis.min ?? 0) : p.yAxis.max);
  const after = {...m, xAxis, yAxis};
  const old = a.project(left(m), top(m)),
    next = b.project(left(after), top(after));
  return {...after, x: precise(m.x + old.x - next.x), y: precise(m.y + old.y - next.y)};
}
