import {withTextOrigin} from "../print/text-source.js";
import type {NerveDiagramMark, FiberAnchor, FiberFeature} from "./nerve-types.js";
import type {DiagramPoint} from "../graphics/diagram-types.js";
import {cellSymbol, terminalSymbol} from "./nerve-symbol.js";
import {polyline, xy} from "../graphics/projected.js";

function boxPath({x, y}: DiagramPoint, width: number, height: number, corner = 0) {
  const r = Math.min(corner, width / 2, height / 2),
    l = x - width / 2,
    t = y - height / 2;
  if (!r) return "M" + [l, t] + "h" + width + "v" + height + "h" + -width + "Z";
  const a = width - 2 * r,
    b = height - 2 * r;
  return (
    "M" +
    [l + r, t] +
    "h" +
    a +
    "q" +
    [r, 0, r, r] +
    "v" +
    b +
    "q" +
    [0, r, -r, r] +
    "h" +
    -a +
    "q" +
    [-r, 0, -r, -r] +
    "v" +
    -b +
    "q" +
    [0, -r, r, -r] +
    "Z"
  );
}
export function nerveLayout(m: NerveDiagramMark) {
  const {fibers, unit, ruler: r} = m,
    fs = m.fontSize ?? 25,
    scale = m.scale ?? 1;
  const ids = new Map(fibers.map((f) => [f.id, f])),
    points = new Map(m.sites.map((q) => [q.id, q]));
  if (!ids.size || ids.size !== fibers.length || !points.size || points.size !== m.sites.length)
    throw Error("Nerve rows and sites must have unique identifiers");
  if (!(unit > 0)) throw new RangeError("Distance unit must be positive");
  function row(id: string) {
    const f = ids.get(id);
    if (!f) throw Error("Missing nerve row " + id);
    return f;
  }
  function site(id: string) {
    const q = points.get(id);
    if (!q) throw Error("Missing distance site " + id);
    return q;
  }
  function value(a: FiberAnchor): number {
    if (typeof a === "number") return a;
    if (typeof a === "string") return site(a).at;
    const lo = site(a.from).at;
    return lo + (site(a.to).at - lo) * (a.fraction ?? 0.5);
  }
  const point = (at: FiberAnchor, y: number) => ({x: unit * value(at), y});
  const top = Math.min(...fibers.map((q) => q.y)),
    bottom = Math.max(...fibers.map((q) => q.y));
  const sites = m.sites.map((spec) => {
    const a = spec.from ? row(spec.from).y : top,
      b = spec.to ? row(spec.to).y : bottom;
    const start = point(spec.id, Math.min(a, b) - (spec.above ?? fs * 0.64));
    const end = point(spec.id, Math.max(a, b) + (spec.below ?? fs * 0.64));
    const display =
      spec.value?.text === "auto"
        ? withTextOrigin(spec.value, {...spec.value, text: String(+spec.at.toFixed(4))})
        : spec.value;
    return {spec, start, end, display, tick: r ? point(spec.id, r.y) : undefined};
  });
  const xs = sites.map((q) => q.start.x);
  const left = Math.min(...xs),
    right = Math.max(...xs);
  const ruler = r && {
    spec: r,
    left,
    right,
    y: r.y,
    mid: {x: (left + right) / 2, y: r.y},
    height: r.height ?? fs * 0.34,
    ticks: [...new Set([...xs, ...(r.ticks ?? []).map((v) => v * unit)])],
  };
  const rows = fibers.map((spec, i) => {
    const {y, plain} = spec,
      s = spec.scale ?? scale,
      v = spec.variant ?? (i % 3) + 1,
      sw = spec.strokeWidth ?? m.strokeWidth ?? 2;
    if (spec.start >= spec.end) throw new RangeError("A nerve row needs a positive span");
    if ((spec.coreWidth ?? 0) >= sw) throw new RangeError("The white core must fit the fiber");
    const start = point(spec.start, y),
      end = point(spec.end, y);
    const cell = plain ? undefined : cellSymbol(start, s, v);
    const terminal = plain ? undefined : terminalSymbol(end, s, v);
    const features = (spec.features ?? []).map((q: FiberFeature) => {
      const pos = point(q.at, y);
      switch (q.kind) {
        case "relay": {
          const h = q.scale ?? s,
            tip = {x: pos.x - 35 * h, y};
          return {
            kind: q.kind,
            spec: q,
            pos,
            cell: cellSymbol(pos, h, v),
            tip,
            scale: h,
            terminal: terminalSymbol(tip, h, v),
          } as const;
        }
        case "box":
          return {kind: q.kind, spec: q, pos, d: boxPath(pos, q.width, q.height, q.corner)} as const;
        case "break":
          return {kind: q.kind, spec: q, pos, size: q.size ?? fs * 0.48} as const;
        case "stimulus": {
          const length = q.length ?? fs * 0.98,
            tail = {x: pos.x, y: y - length};
          return {kind: q.kind, spec: q, pos, tail, length} as const;
        }
      }
    });
    const relays = features.filter((f) => f.kind === "relay").sort((a, b) => a.pos.x - b.pos.x);
    let cursor = cell?.exit ?? start;
    let line = "";
    const count = spec.myelinCount ?? 0;
    const depth = spec.myelinHeight ?? 9 * s, gap = spec.myelinGap ?? 4 * s;
    if (!Number.isInteger(count) || count < 0 || count > 64 || !(depth > 0) || !(gap >= 0))
      throw new RangeError("Invalid myelin count, height or nodal gap");
    const sheaths: {x: number; y: number; width: number; height: number; d: string}[] = [];
    // Lay out each axon separately so no wrap crosses a synapse or cell body.
    function extend(tip: DiagramPoint) {
      const length = tip.x - cursor.x;
      if (length <= 0) return;
      line += polyline(cursor, tip);
      if (!count) return;
      const inset = Math.min(length * 0.1, Math.max(depth * 0.64, 5 * s));
      const span = length - 2 * inset;
      const space = Math.min(gap, (span / count) * 0.55);
      const width = (span - (count - 1) * space) / count;
      const height = Math.min(depth, width);
      for (let n = 0; n < count; n++) {
        const x = cursor.x + inset + width / 2 + n * (width + space);
        sheaths.push({x, y, width, height, d: boxPath({x, y}, width, height, height * 0.43)});
      }
    }
    for (const relay of relays) {
      extend(relay.tip);
      cursor = relay.cell.exit;
    }
    extend(end);
    return {
      spec,
      start,
      end,
      mid: {x: (start.x + end.x) / 2, y},
      scale: s,
      variant: v,
      sw,
      cell,
      terminal,
      sheaths,
      line,
      features,
      labelX: plain ? -fs * 0.52 : -s * 20 - fs * 0.54,
    };
  });
  const distances = (m.distances ?? []).map((spec) => {
    const y = row(spec.row).y + spec.offset;
    const a = point(spec.from, y),
      b = point(spec.to, y);
    return {spec, a, b, mid: {x: (a.x + b.x) / 2, y}, length: Math.abs(b.x - a.x)};
  });
  return {rows, sites, distances, ruler, scale, fs, unit, value, point, top, bottom, left, right};
}

export function breakPath({x, y}: DiagramPoint, size: number) {
  const h = size * 0.5;
  const stroke = (x: number) => "M" + xy({x, y: y - h}) + "c" + [h, -0.02 * h, -h, h * 1.58, 0, 2 * h];
  return stroke(x - 0.42 * h) + stroke(x + 0.42 * h);
}
