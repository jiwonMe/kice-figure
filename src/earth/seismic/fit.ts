import {cardLayout} from "../../diagrams/card-layout.js";
import {labelBox, type OffsetLabel} from "../../graphics/diagram-label.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {offsetPoint} from "../../graphics/diagram-vector.js";
import {scaleRect} from "../../maps/map-scale.js";
import {at} from "../../workspace/figure-path.js";
import type {SeismicMapMark as MapMark} from "./types.js";
import {length, quantity, study, candidates, rim, add} from "./geometry.js";
import {mapCaptions} from "./layout.js";
import {round} from "./edit.js";

type Box = Point & {width: number; height: number};
const rect = (c: Point, w: number, h = w): Box => ({x: c.x - w / 2, y: c.y - h / 2, width: w, height: h});
const cover = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
function cardBoxes(m: MapMark) {
  const g = study(m);
  return m.stations.flatMap((s) => {
    const c = s.card;
    if (!c) return [];
    const {width, height} = cardLayout(
      c,
      quantity(c.text, s.distance, undefined, g?.stations.includes(s) ? g.depth : undefined),
      c.fontSize ?? m.fontSize ?? 21,
    );
    return [rect({x: s.x + c.dx, y: s.y + c.dy}, width, height)];
  });
}
function points(m: MapMark) {
  const g = study(m),
    list: Point[] = m.stations.slice();
  if (g?.point) {
    list.push(g.point);
    if (g.stations.length === 2 && m.construction?.foot) list.push(g.pair.foot);
  }
  return list.concat(candidates(m)?.ends ?? []);
}
function lines(m: MapMark) {
  const g = study(m),
    c = m.construction,
    pair = candidates(m);
  const list: [Point, Point][] = [];
  if (g && c) {
    if (c.chord !== false) for (const q of g.axes) if (q.chord) list.push([...q.chord]);
    if (c.baseline) g.stations.forEach((s, i) => list.push([s, g.stations[(i + 1) % g.stations.length]]));
    if (c.rays && g.point) for (const s of g.stations) list.push([s, g.point]);
  }
  for (const s of m.stations) {
    if (s.measure) list.push([s, rim(s, m.kmScale)]);
    if (s.card) list.push([s, {x: s.x + s.card.dx, y: s.y + s.card.dy}]);
  }
  if (pair) list.push([pair.ends[0], pair.ends[1]]);
  return list;
}
function crosses([a, b]: [Point, Point], q: Box) {
  let lo = 0,
    hi = 1;
  for (const axis of ["x", "y"] as const) {
    const v = b[axis] - a[axis],
      start = q[axis] - a[axis],
      end = start + (axis === "x" ? q.width : q.height);
    if (Math.abs(v) < 1e-8) {
      if (start > 0 || end < 0) return false;
      continue;
    }
    lo = Math.max(lo, Math.min(start / v, end / v));
    hi = Math.min(hi, Math.max(start / v, end / v));
  }
  return lo <= hi;
}
function clipsCircle(c: Point, r: number, b: Box) {
  const u = Math.abs(c.x - b.x - b.width / 2),
    v = Math.abs(c.y - b.y - b.height / 2);
  return (
    Math.hypot(Math.max(0, u - b.width / 2), Math.max(0, v - b.height / 2)) < r &&
    Math.hypot(u + b.width / 2, v + b.height / 2) > r
  );
}
/** Reflow only the annotation offsets. Preserve labels placed clear of the ink,
 * including explicit leaders. Never bake numeric substitutions into the source. */
export function arrangeCaptions(m: MapMark) {
  const next = structuredClone(m),
    fs = m.fontSize ?? 21;
  const frame = {x: 0, y: 0, width: m.width, height: m.height};
  const occupied = points(m)
    .map((p) => rect(p, 2 * (m.dotRadius ?? fs * 0.18) + 2))
    .concat(cardBoxes(m));
  const segments = lines(m);
  if (m.north)
    occupied.push({
      x: m.north.x - m.north.height * 0.36,
      y: m.north.y - m.north.height,
      width: m.north.height * 0.56,
      height: m.north.height,
    });
  if (m.scaleBar) occupied.push(scaleRect(m.scaleBar, m.scaleBar.km * m.kmScale));
  const fixed = (p: (string | number)[]) => p.includes("measure");
  const captions = mapCaptions(m)
    .filter((c) => c.value.text)
    .sort((a, b) => Number(fixed(b.path)) - Number(fixed(a.path)));
  for (const caption of captions) {
    const {at: anchor, value, path} = caption;
    const b = labelBox(value, anchor, fs, caption.dx, caption.dy);
    const box = rect(b, b.width, b.height);
    if (fixed(path)) {
      occupied.push(box);
      continue;
    }
    const cost = (p: Point) => {
      const q = rect(p, b.width, b.height);
      const area = b.width * b.height;
      let penalty = 160 * Math.max(0, 1 - cover(q, frame) / area);
      for (const other of occupied) {
        const overlap = cover(q, other);
        if (overlap > 0) penalty += 35 + (150 * overlap) / area;
      }
      for (const s of m.stations) if (s.distance && clipsCircle(s, s.distance * m.kmScale, q)) penalty += 15;
      for (const line of segments) if (crosses(line, q)) penalty += 10;
      // Prevent ambiguous leaders drawn through unrelated captions or observation points.
      for (const other of occupied)
        if (crosses([p, anchor], other) && !cover(rect(anchor, 1), other) && !cover(q, other)) penalty += 3;
      return penalty + (length(p, b) / fs) * 0.72 + length(p, anchor) / fs;
    };
    let best: Point = b,
      score = cost(b);
    if (score > 4) {
      for (const gap of [0.36, 0.86, 1.4, 2.3])
        for (let d = 0; d < 360; d += 22.5) {
          const u = offsetPoint({x: 0, y: 0}, d, 1);
          const half = Math.min(b.width / (2 * Math.abs(u.x)), b.height / (2 * Math.abs(u.y)));
          const p = add(anchor, u, half + gap * b.size),
            v = cost(p);
          if (v < score) {
            best = p;
            score = v;
          }
        }
    }
    if (best !== b) {
      const target = at(next, path) as OffsetLabel;
      target.dx = round(best.x - anchor.x);
      target.dy = round(best.y - anchor.y);
      if (length(best, anchor) > Math.max(b.width, b.height) / 2 + b.size * 0.79) target.leader = true;
    }
    occupied.push(rect(best, b.width, b.height));
  }
  return next;
}

function extent(m: MapMark) {
  const fs = m.fontSize ?? 21;
  const rects = m.stations.map((s) => rect(s, 2 * Math.max((s.distance ?? 0) * m.kmScale, fs * 0.62)));
  const pair = candidates(m);
  if (pair) for (const p of pair.ends) rects.push(rect(p, 2.5 * fs));
  rects.push(...cardBoxes(m));
  const x = Math.min(...rects.map((b) => b.x)),
    y = Math.min(...rects.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...rects.map((b) => b.x + b.width)) - x,
    height: Math.max(...rects.map((b) => b.y + b.height)) - y,
  };
}
/** Fit the physical construction as a unit. Scale km and positions together, keeping
 * focal depth, station separations in km, caption text and binding IDs unchanged. */
export function fitStudy(m: MapMark) {
  const fs = m.fontSize ?? 21,
    pad = Math.min(m.width * 0.06, m.height * 0.06, fs * 0.5);
  const reserve = m.north ? Math.min(m.width * 0.14, m.north.height * 0.6 + pad) : 0;
  const w = m.width - 2 * pad - reserve;
  const h = m.height - 2 * pad - (m.scaleBar ? Math.min(m.height * 0.2, (m.scaleBar.fontSize ?? 15) * 1.42) : 0);
  function scale(k: number): MapMark {
    return {
      ...m,
      kmScale: m.kmScale * k,
      stations: m.stations.map((s) => ({
        ...s,
        x: s.x * k,
        y: s.y * k,
        ...(s.card ? {card: {...s.card, dx: s.card.dx * k, dy: s.card.dy * k}} : {}),
        ...(s.measure?.bend != null ? {measure: {...s.measure, bend: s.measure.bend * k}} : {}),
      })),
    };
  }
  let n = scale(1),
    b = extent(n);
  if (b.width > w || b.height > h) {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 24; i++) {
      const k = (lo + hi) / 2,
        q = extent(scale(k));
      if (q.width > w || q.height > h) hi = k;
      else lo = k;
    }
    // A card can be larger than the frame independently of the map scale.
    // Keep the geometry useful if text itself must be resized by the author.
    n = scale(lo || Math.min(1, w / b.width, h / b.height));
    b = extent(n);
  }
  const dx = pad + reserve + (w - b.width) / 2 - b.x,
    dy = pad + (h - b.height) / 2 - b.y;
  for (const s of n.stations) {
    s.x += dx;
    s.y += dy;
  }
  if (m.north) n.north = {...m.north, x: pad + m.north.height * 0.34, y: pad + m.north.height};
  if (m.scaleBar) {
    const bar = m.scaleBar,
      span = n.kmScale * bar.km;
    const box = scaleRect(bar, span);
    n.scaleBar = {...bar, x: m.width - pad - box.width + bar.x - box.x, y: m.height - pad};
  }
  return arrangeCaptions(n);
}
