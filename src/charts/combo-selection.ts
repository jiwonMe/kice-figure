import {t} from "../i18n/index.js";
import type {ComboChartMark as Chart} from "./combo-types.js";
import {comboPart, updateComboSeries} from "./combo-edit.js";
import {comboLayout} from "./combo-geometry.js";

/** Place a new name on the less crowded side of an observation. */
export function nameComboSample(m: Chart, j: number, i: number): Chart {
  const l = comboLayout(m),
    trace = l.traces[j],
    p = trace?.samples[i];
  if (!p) return m;
  const {fs, width, height} = l,
    s = trace.s;
  const sign = p.x < width / 2 ? 1 : -1;
  const dx = sign * fs * 2.2;
  const clearance = (dy: number) => {
    const x = p.x + dx,
      y = p.y + dy;
    let best = Math.min(height + y, -y);
    for (const row of l.traces)
      for (const q of row.samples)
        if (q && Math.abs(q.x - x) < fs * 1.35) {
          const dist = row.s.kind === "bar" && (q.y - y) * (q.base - y) < 0 ? 0 : Math.abs(q.y - y);
          best = Math.min(best, dist);
        }
    return best;
  };
  const h = fs * 1.35,
    dy = clearance(-h) >= clearance(h) ? -h : h;
  return updateComboSeries(m, j, {
    labelAt: i,
    label: {text: s.name, dx, dy, haloWidth: fs * 0.15, ...s.label, leader: true},
  });
}

export function comboSelection(m: Chart, focus: string[]) {
  const hits = focus.map((key) => comboPart(m, key)).filter((q) => q?.kind === "value" || q?.kind === "series");
  if (hits.length !== focus.length) return;
  if (hits.length === 1) {
    const q = hits[0];
    if (q.kind !== "value" || m.series[q.j].values[q.i] === null) return;
    return {
      title: m.series[q.j].label ? t("이름표를 이 값에 연결") : t("이 값에 계열 이름 붙이기"),
      icon: "label",
      apply: () => nameComboSample(m, q.j, q.i),
    };
  }
  const indices = [...new Set(hits.map((q) => q.j))];
  const bars = indices.filter((j) => m.series[j].kind === "bar");
  if (bars.length !== 1 || indices.length < 2) return;
  const bar = bars[0];
  const reset = indices.every((j) => j === bar || m.series[j].alignBar === bar);
  return {
    title: reset ? t("범주 가운데로 정렬") : t("선택한 막대에 점 맞추기"),
    icon: "align",
    apply: () => {
      const next = structuredClone(m);
      for (const j of indices)
        if (j !== bar) {
          if (reset) delete next.series[j].alignBar;
          else next.series[j].alignBar = bar;
        }
      return next;
    },
  };
}
