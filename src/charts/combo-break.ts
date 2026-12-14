import {AxisBreakError, clamp, compact, suggestBreak} from "./axis-break.js";
import {comboLayout} from "./combo-geometry.js";
import type {ComboChartMark as Chart, ComboSide, ComboBreak} from "./combo-types.js";

/** Never use raw bar heights for stacked data. The printed boundaries are cumulative. */
export function comboBreak(m: Chart): ComboBreak {
  const {axes, traces} = comboLayout({...m, cut: undefined});
  function gap(side: ComboSide) {
    const {min, max, base} = axes[side]!;
    const values = traces.filter((t) => t.side === side).flatMap((t) => t.samples.flatMap((q) => (q ? [q.end] : [])));
    return suggestBreak(min, max, [base, ...values]);
  }
  const left = gap("left");
  if (!axes.right) return left;
  const right = gap("right");
  return {...left, right: {low: right.low, high: right.high}, at: compact(clamp((right.at + left.at) / 2, 0.12, 0.88))};
}

/** Table edits may fill a formerly empty interval. Keep every measurement visible. */
export function keepComboBreak(m: Chart): Chart {
  if (!m.cut) return m;
  let obj = m;
  if (!m.right && m.cut.right) {
    const {right, ...cut} = m.cut;
    obj = {...m, cut};
  } else if (m.right && !m.cut.right) {
    obj = {...m, cut: {...m.cut, right: comboBreak(m).right}};
  }
  try {
    comboLayout(obj);
    return obj;
  } catch (e) {
    if (!(e instanceof AxisBreakError)) throw e;
    const {cut, ...uncut} = obj;
    return uncut;
  }
}
