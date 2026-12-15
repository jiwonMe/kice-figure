import {clean, type Call} from "../model.js";
import {observationScale, tableMasks} from "../science/observations.js";
import {directState} from "./binding.js";
import type {ToolSpec, Node} from "./spec.js";

/** Only offer a data edit when the drawing directly references a matrix.
 * Computed values can depend on many different fields and aren't invertible. */
export function observationInput(spec: ToolSpec, panel: Node) {
  if (panel.type !== "observations") return;
  const state = spec.state;
  const props = panel.props;
  const key = directState(props?.data);
  const raw = key && state[key];
  if (
    !key ||
    !Array.isArray(raw) ||
    raw.length < 2 ||
    !raw.every((row) => Array.isArray(row) && row.every((x) => typeof x === "number"))
  )
    return;
  const data = raw as number[][];
  const lowKey = directState(props?.low),
    highKey = directState(props?.high);
  const low = lowKey ? state[lowKey] : (props?.low ?? 0);
  const high = highKey ? state[highKey] : (props?.high ?? 0);
  const mask = directState(props?.mask);
  const ys = data.flatMap((r) => r.slice(1));
  const scale = typeof low === "number" && typeof high === "number" ? observationScale(ys, low, high) : undefined;
  function moved(row: number, col: number, v: number): Call["args"] {
    const next = data.map((r, i) => (i === row ? r.map((x, j) => (j === col ? clean(v) : x)) : r));
    const patch: Call["args"] = {[key!]: next};
    if (!scale) return patch;
    // While dragging, pin only an automatic bound that would otherwise move.
    const extent = observationScale(
      next.flatMap((r) => r.slice(1)),
      Number(low),
      Number(high),
    );
    if (lowKey && extent.min !== scale.min) patch[lowKey] = scale.min;
    if (highKey && extent.max !== scale.max) patch[highKey] = scale.max;
    return patch;
  }
  return {data, key, mask, lowKey, highKey, scale, moved};
}

export function observationGrid(spec: ToolSpec, k: string, field: "mask" | "data") {
  for (const panel of Object.values(spec.elements)) {
    if (panel.type !== "observations" || directState(panel.props?.[field]) !== k) continue;
    const key = directState(panel.props?.data);
    const raw = key ? spec.state[key] : panel.props?.data;
    if (
      !Array.isArray(raw) ||
      !raw.length ||
      !raw.every((row) => Array.isArray(row) && row.every((v) => typeof v === "number"))
    )
      continue;
    const matrix = raw as number[][];
    const value = (name: string) => {
      const p = panel.props?.[name],
        binding = directState(p);
      return binding ? spec.state[binding] : p;
    };
    const series = value("series");
    const vertical = value("vertical"),
      horizontal = value("horizontal");
    const y = typeof vertical === "string" ? vertical : "측정값";
    const headers = matrix[0].map((_, i) => {
      if (!i) return typeof horizontal === "string" ? horizontal : "가로축";
      const s = Array.isArray(series) && typeof series[i - 1] === "string" ? series[i - 1] : "ABC"[i - 1];
      return matrix[0].length === 2 ? y : s + " " + y;
    });
    const codes = tableMasks(field === "mask" ? String(spec.state[k] ?? "") : "", matrix);
    return {matrix, codes, headers};
  }
}
