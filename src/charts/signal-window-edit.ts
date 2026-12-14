import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {SignalInset, SignalPlotMark} from "./signal-types.js";
import type {SignalWindow, WindowBox} from "./signal-window.js";
import {middle, insideWindow} from "./signal-window.js";
import {signalLayout} from "./signal-geometry.js";

type Plot = ReturnType<typeof signalLayout>;
const tidy = (v: number) => +v.toPrecision(10);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
type Edge = -1 | 0 | 1;
export type WindowGesture = {source: boolean; horizontal: Edge; vertical: Edge};

function rectangle(
  b: WindowBox,
  drag: WindowGesture,
  dx: number,
  dy: number,
  shift: boolean,
  minimum: number,
): WindowBox {
  const {horizontal: h, vertical: v} = drag;
  if (!h && !v) {
    if (shift) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    return {...b, x: b.x + dx, y: b.y + dy};
  }
  let w = h ? Math.max(minimum, b.width + h * dx) : b.width;
  let t = v ? Math.max(minimum, b.height + v * dy) : b.height;
  if (shift && h && v) {
    const zoom = Math.max(
      minimum / b.width,
      minimum / b.height,
      Math.abs(dx / b.width) > Math.abs(dy / b.height) ? w / b.width : t / b.height,
    );
    w = b.width * zoom;
    t = b.height * zoom;
  }
  return {x: b.x + (h < 0 ? b.width - w : 0), y: b.y + (v < 0 ? b.height - t : 0), width: w, height: t};
}

function domain(box: WindowBox, invert: Plot["invert"]) {
  const a = invert(box),
    b = invert({x: box.x + box.width, y: box.y + box.height});
  return {
    xMin: tidy(Math.min(a.x, b.x)),
    xMax: tidy(Math.max(a.x, b.x)),
    yMin: tidy(Math.min(a.y, b.y)),
    yMax: tidy(Math.max(a.y, b.y)),
  };
}
export function dragWindow(
  plot: Plot,
  w: SignalWindow,
  drag: WindowGesture,
  dx: number,
  dy: number,
  shift = false,
): SignalInset {
  const box = rectangle(drag.source ? w.source : w.target, drag, dx, dy, shift, plot.fs * (drag.source ? 0.14 : 1.1));
  if (drag.source) {
    const d = domain(box, plot.invert);
    return d.xMin < d.xMax && d.yMin < d.yMax ? {...w.v, ...d} : w.v;
  }
  return {...w.v, x: tidy(box.x), y: tidy(box.y), width: tidy(box.width), height: tidy(box.height)};
}

function intersects(a: WindowBox, b: WindowBox) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
function selectionArea(plot: Plot, picked: Point[]): WindowBox {
  const r = plot.rect;
  let x = Infinity,
    y = Infinity,
    x2 = -Infinity,
    y2 = -Infinity;
  for (const p of picked) {
    x = Math.min(x, p.x);
    y = Math.min(y, p.y);
    x2 = Math.max(x2, p.x);
    y2 = Math.max(y2, p.y);
  }
  const w = Math.max(x2 - x + plot.fs * 1.25, r.width * 0.12),
    h = Math.max(y2 - y + plot.fs * 1.25, r.height * 0.12);
  return {x: (x + x2 - w) / 2, y: (y + y2 - h) / 2, width: w, height: h};
}

function area(plot: Plot, points: Point[], picked: Point[]) {
  const r = plot.rect;
  // A selected group can span auxiliary scales. Fit its projected points,
  // then convert back once to the primary axes used by the document.
  if (picked.length) return selectionArea(plot, picked);
  // No prior selection: use a bounded grid search for the densest group.
  const width = r.width * 0.19,
    height = r.height * 0.21;
  let count = -1,
    best = {x: r.x + r.width * 0.4, y: r.y + r.height * 0.4, width, height};
  if (points.length)
    for (let i = 0; i <= 10; i++)
      for (let j = 0; j <= 10; j++) {
        const b = {
          x: r.x - width * 0.12 + ((r.width - width * 0.76) * i) / 10,
          y: r.y - height * 0.12 + ((r.height - height * 0.76) * j) / 10,
          width,
          height,
        };
        const score = points.reduce((sum, p) => sum + Number(insideWindow(p, b)), 0);
        if (score > count) {
          count = score;
          best = b;
        }
      }
  // A grid boundary can bisect several nearly coincident marks. Refit to
  // their centres with room for the symbols on both sides of that edge.
  const pad = plot.fs * 0.45;
  const extent = {x: best.x - pad, y: best.y - pad, width: width + 2 * pad, height: height + 2 * pad};
  const cluster = points.filter((q) => insideWindow(q, extent));
  return cluster.length ? selectionArea(plot, cluster) : best;
}

export function addSignalInset(m: SignalPlotMark, picked: Point[] = []) {
  const current = m.insets ?? [];
  if (current.length >= 8) return m;
  const plot = signalLayout(m),
    r = plot.rect;
  const points = plot.traces.flatMap((t) => t.points.map((q) => q.point));
  const source = area(plot, points, picked),
    c = middle(source);
  const width = clamp(source.width * 2.4, r.width * 0.28, r.width * 0.43);
  const height = clamp(source.height * 2.4, r.height * 0.3, r.height * 0.5);
  const obstacles = [source, ...plot.insets.flatMap((w) => [w.source, w.target])];
  const labels = plot.traces.flatMap((t) => (t.series.label ? [t.label] : []));
  let best = Infinity,
    x = 0,
    y = 0;
  for (let i = 0; i <= 5; i++)
    for (let j = 0; j <= 5; j++) {
      const b = {
        x: r.x + (r.width - width) * (0.12 + i * 0.15),
        y: r.y + (r.height - height) * (0.12 + j * 0.15),
        width,
        height,
      };
      const p = middle(b);
      const crosses = plot.insets.some((w) =>
        [0.25, 0.5, 0.75].some((f) => insideWindow({x: c.x + f * (p.x - c.x), y: c.y + f * (p.y - c.y)}, w.target)),
      );
      const cost =
        obstacles.reduce((n, a) => n + Number(intersects(b, a)) * 1e6, 0) +
        (crosses ? 9 : 0) +
        labels.reduce((n, a) => n + Number(insideWindow(a, b)), 0) * 2 +
        points.reduce((n, a) => n + Number(insideWindow(a, b)), 0) +
        Math.hypot((p.x - c.x) / r.width, (p.y - c.y) / r.height) * 0.5;
      if (cost < best) {
        best = cost;
        x = b.x;
        y = b.y;
      }
    }
  const inset: SignalInset = {
    ...domain(source, plot.invert),
    x: tidy(x),
    y: tidy(y),
    width: tidy(width),
    height: tidy(height),
  };
  return {...m, insets: [...current, inset]};
}
