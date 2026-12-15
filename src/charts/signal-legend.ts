import {seriesKey} from "./series-key.js";
import type {SignalPlotMark, SignalTrace} from "./signal-types.js";

export function signalKeys(m: SignalPlotMark) {
  if (!m.legend) return;
  const series = m.series.map((s): SignalTrace & {name: string} =>
    s.name ? (s as SignalTrace & {name: string}) : {...s, name: s.id},
  );
  return seriesKey({series, legend: m.legend}, m.fontSize ?? 26, m.strokeWidth ?? 2.55, (s) => {
    if (s.kind === "curve") return s.dot ?? s.knots.find((k) => k.dot)?.dot;
    if (s.kind === "wave") return s.probes?.find((k) => k.dot)?.dot;
  });
}

export function withSignalLegend(m: SignalPlotMark, columns = Math.min(3, m.series.length)): SignalPlotMark {
  const fs = m.fontSize ?? 26;
  return {
    ...m,
    series: m.series.map((s) => ({...s, name: s.name || s.id, hideLegend: false})),
    legend: {
      x: fs,
      y: -m.yAxis.unit * m.yAxis.max - fs * 2.2,
      columns: Math.max(1, columns),
      fontSize: fs * 0.92,
      swatchWidth: fs * 1.65,
      gap: fs * 0.47,
      frame: false,
    },
  };
}
