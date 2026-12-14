import {clamp, compact} from "./axis-break.js";
import {radarDirection, type radarLayout} from "./radar-geometry.js";
import type {RadarChartMark as Chart} from "./radar-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {eraseSpoke, setRadarValue} from "./radar-data.js";

export function makeRadar(x: number, y: number, k = 1): Chart {
  return {
    type: "radarChart",
    x: x - 29 * k,
    y: y + 7 * k,
    radius: 113 * k,
    strokeWidth: k,
    fontSize: 15 * k,
    spokes: [{text: "주거 지역"}, {text: "녹지 지역"}, {text: "공업 지역"}, {text: "상업 지역"}],
    axis: {max: 60, step: 20},
    numberSpoke: 2,
    ticks: "none",
    series: [
      {name: "A", values: [20, 10, 5, 42]},
      {name: "B", values: [57, 36, 2, 7]},
      {name: "C", values: [23, 58, 19, 1]},
    ],
    autoLegend: true,
    legend: {x: 101 * k, y: 46 * k, swatchWidth: 26 * k, fontSize: 15 * k, rowHeight: 19 * k, padding: 7 * k},
  };
}
export function radarPart(m: Chart, key: string) {
  const [kind, a, b] = key.split(":"),
    i = Number(a),
    j = Number(b);
  if (kind === "chart" || kind === "axis" || (kind === "legend" && m.legend)) return {kind, i: 0, j: 0} as const;
  if (kind === "spoke" && m.spokes[i]) return {kind, i, j: 0} as const;
  if (kind === "series" && m.series[i]) return {kind, i: 0, j: i} as const;
  if (kind === "value" && m.spokes[j] && m.series[i]) return {kind, i: j, j: i} as const;
}
export function removeRadarPart(m: Chart, id: string): Chart {
  const p = radarPart(m, id);
  if (!p) return m;
  switch (p.kind) {
    case "legend": {
      const {legend, autoLegend, ...next} = m;
      return next;
    }
    case "spoke":
      return eraseSpoke(m, p.i);
    case "series":
      return m.series.length === 1 ? m : {...m, series: m.series.filter((_, j) => j !== p.j)};
    case "value":
      return setRadarValue(m, p.j, p.i, null);
    default:
      return m;
  }
}
export function nearestSpoke(m: Chart, p: DiagramPoint) {
  const a = Math.atan2(p.x / (m.aspect ?? 1), -p.y) - ((m.rotation ?? 0) * Math.PI) / 180;
  const n = m.spokes.length;
  return ((Math.round((a * n) / (2 * Math.PI)) % n) + n) % n;
}
export function radarValue(l: ReturnType<typeof radarLayout>, i: number, p: DiagramPoint, shift = false, free = false) {
  const {scale, spokes} = l;
  const v = scale.invert(spokes[i].distance(p));
  const step = scale.interval / (shift ? 1 : 10);
  return clamp(free ? v : compact(scale.min + Math.round((v - scale.min) / step) * step), scale.min, scale.max);
}
export function turnRadar(m: Chart, p: DiagramPoint, shift = false, spoke = 0) {
  const raw = (Math.atan2(p.x / (m.aspect ?? 1), -p.y) * 180) / Math.PI - (spoke * 360) / m.spokes.length;
  const angle = ((raw + 540) % 360) - 180;
  const step = shift ? 15 : 0.1;
  return compact(Math.round(angle / step) * step);
}
export function growRadar(m: Chart, delta: DiagramPoint, shift = false) {
  const q = radarDirection(m, 0);
  const f = shift ? 10 : 0.1;
  return Math.max(10, compact(Math.round((m.radius + q.distance(delta)) / f) * f));
}

/** Move only the leader attachment along visible edges, keeping its caption in place. */
export function radarLeader(l: ReturnType<typeof radarLayout>, j: number, p: DiagramPoint, shift = false) {
  const {s, samples, anchor, edge} = l.traces[j];
  const {label} = s;
  if (!anchor || !label) return s;
  let best = Infinity,
    next = s;
  samples.forEach((a, i) => {
    const b = samples[(i + 1) % samples.length];
    if (!a || !b) return;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const r = dx * dx + dy * dy;
    const at = shift || r === 0 ? 0.5 : clamp(compact(((p.x - a.x) * dx + (p.y - a.y) * dy) / r), 0, 1);
    const x = a.x + at * dx,
      y = a.y + at * dy;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best || (d === best && edge === i)) {
      best = d;
      next = {
        ...s,
        edge: i,
        at,
        label: {
          ...label,
          dx: compact((label.dx ?? l.fs * 2) + anchor.x - x),
          dy: compact((label.dy ?? -l.fs * 1.6) + anchor.y - y),
        },
      };
    }
  });
  return next;
}
