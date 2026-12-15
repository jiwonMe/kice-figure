import {acrossBreak} from "./signal-break.js";
import {plotReadings} from "./readings.js";
import {syncPlotLinks} from "./plot-links.js";
import {printSignalPoint} from "./signal-values.js";
import {signalAxes} from "./signal-scales.js";
import {signalWindow} from "./signal-window.js";
import {cubicSegment, curvePath, type CurveKnot} from "../graphics/cubic.js";
import {checkGrid} from "../graphics/diagram-grid.js";
import {between} from "../graphics/diagram-vector.js";
import type {SignalPlotMark} from "./signal-types.js";

import {stepGeometry} from "./signal-steps.js";
import {waveGeometry} from "./signal-wave.js";
export {maxCycles, waveGeometry} from "./signal-wave.js";

export function signalLayout(m: SignalPlotMark) {
  syncPlotLinks(m);
  const {xAxis: X, yAxis: Y, fontSize: fs = 26} = m;
  if (new Set(m.series.map((s) => s.id)).size !== m.series.length) throw Error("Duplicate signal ID");
  checkGrid(m.grid);
  const {axes, view, ux, uy} = signalAxes(m);
  const {project, map, invert, x0, y0} = view();
  const origin = project(x0, y0);
  const bounds = (x1: number, x2: number, y1: number, y2: number) => {
    const a = project(x1, y1),
      b = project(x2, y2);
    return {
      a,
      b,
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(b.x - a.x),
      height: Math.abs(b.y - a.y),
      center: between(a, b),
    };
  };
  const rect = bounds(X.min ?? 0, X.max, Y.min ?? 0, Y.max);
  const cuts = new Map(
    axes.flatMap(({axis, key, at, horizontal}) =>
      !axis.hidden && axis.breakAt !== undefined && axis.breakStyle === "across"
        ? [[key, acrossBreak(axis, at(axis.breakAt), horizontal, rect, fs)] as const]
        : [],
    ),
  );
  const bands = (m.bands ?? []).map((band) => {
    const {axis, start, end, lo, hi} = band;
    const other = axis === "x" ? Y : X;
    const a = lo ?? other.min ?? 0,
      b = hi ?? other.max;
    if (end <= start || b <= a) throw new RangeError("Invalid plot band range");
    return {...(axis === "x" ? bounds(start, end, a, b) : bounds(a, b, start, end)), band};
  });
  const traces = m.series.map((series) => {
    const transform = view(series.kind === "curve" ? series : undefined);
    const {map, project, vector, x0, y0} = transform;
    const wave = series.kind === "wave" ? waveGeometry(series) : undefined;
    const steps = series.kind === "steps" ? stepGeometry(series, y0) : undefined;
    const raw = series.kind === "curve" ? series.knots : (steps?.knots ?? wave!.knots);
    const knots = raw.map(
      (k): CurveKnot => ({...map(k), in: k.in && vector(k.in), out: k.out && vector(k.out), smooth: k.smooth}),
    );
    const groups: CurveKnot[][] = [];
    for (const [i, k] of knots.entries()) {
      if (i === 0 || raw[i].breakBefore) groups.push([]);
      groups.at(-1)!.push(k);
    }
    const branches = groups.map((points) => ({d: curvePath(points), points}));
    const points = (series.kind === "wave" ? wave!.probes : raw).map((k) => ({
      knot: printSignalPoint(k),
      point: map(k),
      footX: project(k.x, k.xGuide?.to ?? y0),
      footY: project(k.yGuide?.to ?? x0, k.y),
    }));
    const segments = knots.slice(1).map((b, i) => (raw[i + 1].breakBefore ? undefined : cubicSegment(knots[i], b)));
    const position = (t: number) => {
      if (wave && series.kind === "wave") {
        const x = series.start + (series.end - series.start) * t;
        return project(x, wave.value(x));
      }
      const p = Math.max(0, Math.min(1, t)) * (knots.length - 1),
        i = Math.min(knots.length - 2, Math.floor(p));
      return segments[i]?.at(p - i) ?? knots[Math.round(p)];
    };
    const label = position(series.labelAt ?? 1);
    return {
      series,
      transform,
      wave,
      steps,
      knots,
      points,
      segments,
      position,
      label,
      branches,
      d: branches.map((b) => b.d).join(""),
    };
  });
  const guides = (m.guides ?? []).map((guide) => ({guide, a: guide.from, b: guide.to}));
  const insets = (m.insets ?? []).map((q) => signalWindow(q, project));
  const readings = plotReadings(axes, traces, fs);
  return {fs, axes, cuts, bands, traces, readings, guides, insets, origin, rect, x0, y0, ux, uy, project, map, invert};
}
