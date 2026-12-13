import {closestRuler, type RulerGuide} from "../drawing/ruler-guides.js";
import {markPath, node, type Change, type RecordNode, type Path} from "./figure-path.js";

export type LayerBox = {x: number; y: number; w: number; h: number};
export type LayerBounds = Map<string, LayerBox>;
export type Alignment = "left" | "centerX" | "right" | "top" | "centerY" | "bottom" | "distributeX" | "distributeY";
const round = (v: number) => Math.round(v * 1000) / 1000;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export type LayerMove = (x: number, y: number) => Change[];

/** Collect only author-controlled coordinates. A selected rule moves at both ends. */
export function markTranslation(m: RecordNode, p: Path, rigid = false): LayerMove | undefined {
  if (m.anchor?.mark) return;
  const coords: {path: Path; v: number; horizontal: boolean}[] = [];
  for (const key of ["x", "y", "x2", "y2", "xc", "yc"]) {
    const horizontal = key.startsWith("x"),
      phase = m.encode?.update?.[key] ? "update" : "enter";
    const ref = m.encode?.[phase]?.[key];
    if (num(m[key])) coords.push({path: [...p, key], v: m[key], horizontal});
    else if (num(m[key]?.value) && !m[key].scale)
      coords.push({path: [...p, key, "value"], v: m[key].value, horizontal});
    else if (num(ref?.value) && !ref.scale)
      coords.push({path: [...p, "encode", phase, key, "value"], v: ref.value, horizontal});
    else if (rigid && (m[key] != null || ref != null)) return;
    else if ((key === "x" || key === "y") && !ref) {
      if (m.type === "group") coords.push({path: [...p, "encode", "update", key, "value"], v: 0, horizontal});
      if (m.type === "circuit" || m.type === "setDiagram") coords.push({path: [...p, key], v: 0, horizontal});
    }
  }
  // A single item may have a data-bound axis. Never tear a rigid selection
  // apart by applying only one component of a two-dimensional translation.
  if (!coords.length || (rigid && !coords.some((c) => c.horizontal)) || (rigid && !coords.some((c) => !c.horizontal)))
    return;
  return (dx, dy) => coords.map((c) => [c.path, round(c.v + (c.horizontal ? dx : dy))]);
}
export function layerMotion(doc: unknown, ids: string[]): LayerMove | undefined {
  if (!ids.length) return;
  const moves: LayerMove[] = [];
  for (const id of ids) {
    const mark = node(doc, id);
    const move = id && mark && markTranslation(mark, markPath(id), true);
    if (!move) return;
    moves.push(move);
  }
  return (x, y) => moves.flatMap((f) => f(x, y));
}

export function unionBounds(boxes: LayerBox[]): LayerBox {
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const b of boxes) {
    x = Math.min(x, b.x);
    y = Math.min(y, b.y);
    right = Math.max(right, b.x + b.w);
    bottom = Math.max(bottom, b.y + b.h);
  }
  return boxes.length ? {x, y, w: right - x, h: bottom - y} : {x: 0, y: 0, w: 0, h: 0};
}

export function insideMarquee(b: LayerBox, rect: LayerBox, contain = false) {
  if (contain) return b.x >= rect.x && b.y >= rect.y && b.x + b.w <= rect.x + rect.w && b.y + b.h <= rect.y + rect.h;
  return b.x + b.w >= rect.x && b.y + b.h >= rect.y && b.x <= rect.x + rect.w && b.y <= rect.y + rect.h;
}

export function alignOffsets(boxes: LayerBox[], mode: Alignment) {
  const vertical = ["top", "centerY", "bottom", "distributeY"].includes(mode);
  const key = vertical ? "y" : "x",
    size = vertical ? "h" : "w",
    all = unionBounds(boxes);
  const shifts = boxes.map(() => ({x: 0, y: 0}));
  if (mode === "distributeX" || mode === "distributeY") {
    if (boxes.length < 3) return shifts;
    const order = boxes.map((b, i) => ({b, i})).sort((a, b) => a.b[key] - b.b[key]);
    const first = order[0].b,
      last = order.at(-1)!.b;
    const span = last[key] + last[size] - first[key];
    const gap = (span - boxes.reduce((sum, b) => sum + b[size], 0)) / (boxes.length - 1);
    let cursor = first[key] + first[size] + gap;
    for (const {b, i} of order.slice(1, -1)) {
      shifts[i][key] = cursor - b[key];
      cursor += b[size] + gap;
    }
  } else {
    const factor = mode === "left" || mode === "top" ? 0 : mode === "centerX" || mode === "centerY" ? 0.5 : 1;
    boxes.forEach((b, i) => {
      shifts[i][key] = all[key] - b[key] + (all[size] - b[size]) * factor;
    });
  }
  return shifts;
}

export function alignLayers(doc: unknown, ids: string[], bounds: LayerBounds, mode: Alignment) {
  if (!ids.every((id) => bounds.has(id)) || !layerMotion(doc, ids)) return [];
  const moves = alignOffsets(
    ids.map((id) => bounds.get(id)!),
    mode,
  );
  return ids.flatMap((id, i) => {
    const {x, y} = moves[i];
    if (Math.abs(x) + Math.abs(y) < 1e-5) return [];
    return markTranslation(node(doc, id), markPath(id))!(x, y);
  });
}

/** Match edges and centres within four screen pixels. Shift restricts motion to a single axis. */
export function snapLayerMotion(
  frame: LayerBox,
  others: LayerBox[],
  dx: number,
  dy: number,
  z: number,
  lock = false,
  free = false,
  guides: readonly RulerGuide[] = [],
) {
  const fixed = lock ? (Math.abs(dx) > Math.abs(dy) ? "y" : "x") : undefined;
  const motion = {x: fixed === "x" ? 0 : dx, y: fixed === "y" ? 0 : dy};
  const lines: {x: number; y: number; x2: number; y2: number}[] = [];
  if (!free)
    for (const key of ["x", "y"] as const) {
      if (key === fixed) continue;
      const v = key === "y",
        size = v ? "h" : "w";
      let nearest = 4 / z,
        adjust = 0,
        guide: number | undefined,
        other: LayerBox | undefined;
      for (const b of others)
        for (const a of [0, 0.5, 1])
          for (const f of [0, 0.5, 1]) {
            const value = b[key] + b[size] * a,
              offset = value - (frame[key] + motion[key] + frame[size] * f);
            if (Math.abs(offset) < nearest) {
              nearest = Math.abs(offset);
              adjust = offset;
              guide = value;
              other = b;
            }
          }
      const line = closestRuler(
        guides,
        key,
        [0, 0.5, 1].map((f) => frame[key] + motion[key] + frame[size] * f),
        z,
      );
      if (line) {
        motion[key] += line.delta;
        const x = frame.x + motion.x,
          y = frame.y + motion.y;
        lines.push(
          v
            ? {x: x - 14 / z, y: line.at, x2: x + frame.w + 14 / z, y2: line.at}
            : {x: line.at, y: y - 14 / z, x2: line.at, y2: y + frame.h + 14 / z},
        );
        continue;
      }
      if (guide === undefined || !other) continue;
      motion[key] += adjust;
      const x = frame.x + motion.x,
        y = frame.y + motion.y;
      lines.push(
        v
          ? {x: Math.min(x, other.x), y: guide, x2: Math.max(x + frame.w, other.x + other.w), y2: guide}
          : {x: guide, y: Math.min(y, other.y), x2: guide, y2: Math.max(y + frame.h, other.y + other.h)},
      );
    }
  return {dx: round(motion.x), dy: round(motion.y), lines};
}

export type EdgeDistance = {vertical: boolean; start: number; end: number; at: number; guide?: number};
/** Measure a gap when separated, both edge offsets when projected intervals overlap. */
export function edgeDistances(a: LayerBox, b: LayerBox): EdgeDistance[] {
  const result: EdgeDistance[] = [];
  for (const vertical of [false, true]) {
    const key = vertical ? "y" : "x",
      size = vertical ? "h" : "w";
    const cross = vertical ? "x" : "y",
      span = vertical ? "w" : "h";
    const l = a[key],
      r = l + a[size],
      u = b[key],
      v = u + b[size];
    const lo = Math.max(a[cross], b[cross]),
      hi = Math.min(a[cross] + a[span], b[cross] + b[span]);
    const at = lo <= hi ? (lo + hi) / 2 : a[cross] + a[span] / 2;
    const guide = lo <= hi ? undefined : Math.max(b[cross], Math.min(b[cross] + b[span], at));
    function add(start: number, end: number) {
      if (Math.abs(start - end) > 0.0005) result.push({vertical, start, end, at, guide});
    }
    if (r <= u) add(r, u);
    else if (v <= l) add(l, v);
    else {
      add(l, u);
      add(r, v);
    }
  }
  return result;
}

/** Gaps are defined by neighbouring edges, independently of paint order and item size. */
export function spacingLayout(boxes: LayerBox[]) {
  if (boxes.length < 2) return;
  for (const vertical of [false, true]) {
    const key = vertical ? "y" : "x",
      size = vertical ? "h" : "w";
    const cross = vertical ? "x" : "y",
      span = vertical ? "w" : "h";
    const lo = Math.max(...boxes.map((b) => b[cross])),
      hi = Math.min(...boxes.map((b) => b[cross] + b[span]));
    if (hi < lo - 0.01) continue;
    const order = boxes.map((_, i) => i).sort((i, j) => boxes[i][key] - boxes[j][key]);
    const gaps = order.slice(1).map((index, i) => {
      const prev = boxes[order[i]],
        start = prev[key] + prev[size],
        width = boxes[index][key] - start;
      return {start, width: round(width), at: (lo + hi) / 2};
    });
    if (gaps.some((q) => q.width < -0.01) || (!gaps.some((q) => q.width > 0.01) && hi - lo < 0.01)) continue;
    const gap = gaps[0].width;
    const uniform = gaps.every((g) => Math.abs(g.width - gap) < 0.02);
    function offsets(value: number) {
      const deltas = boxes.map(() => ({x: 0, y: 0}));
      let dx = 0;
      gaps.forEach(({width}, i) => {
        dx += value - width;
        deltas[order[i + 1]][key] = round(dx);
      });
      return deltas;
    }
    return {vertical, order, gap, uniform, gaps, offsets};
  }
}
export type SpacingLayout = NonNullable<ReturnType<typeof spacingLayout>>;
