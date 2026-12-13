import {onImage, onPage, plateGeometry} from "./bitmap-geometry.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {Size} from "./bitmap-edit.js";
import type {BitmapPlateMark as Plate, PlateNote} from "./bitmap-types.js";
import {nearbyInk, type Pixels} from "./pixels.js";

type Box = Point & Size;
type Segment = [Point, Point];
const between = (x: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, x)));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const crosses = (a: Point, b: Point, [c, d]: Segment) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const collides = (a: Box, b: Box, gap: number) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap;

/** Sum darkness once. Candidate captions can then be scored against all
 * pixels under their actual printed text box in constant time. */
function darkness(m: Plate, p: Pixels) {
  const {width: w, height: h, data} = p,
    stride = w + 1;
  const sums = new Uint32Array(stride * (h + 1));
  const sx = w / m.width,
    sy = h / m.height;
  for (let y = 0; y < h; y++) {
    let ink = 0;
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x);
      if (data[i + 3] > 48 && data[i] + data[i + 1] + data[i + 2] < 665) ink++;
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + ink;
    }
  }
  function sample(x: number, y: number) {
    return sums[between(Math.round(y * sy), 0, h) * stride + between(Math.round(x * sx), 0, w)];
  }
  return (r: Box) => {
    const l = r.x - r.width / 2,
      t = r.y - r.height / 2,
      b = t + r.height,
      right = l + r.width;
    const count = sample(right, b) - sample(l, b) - sample(right, t) + sample(l, t);
    return count / Math.max(1, sx * sy * r.width * r.height);
  };
}
function snapTarget(m: Plate, n: PlateNote, p: Pixels) {
  if (n.kind !== "leader" && n.kind !== "point") return n;
  const a = n.kind === "leader" ? n.a : n;
  const rx = Math.min(0.012, ((m.fontSize ?? 18) * 0.31) / m.width),
    ry = Math.min(0.012, ((m.fontSize ?? 18) * 0.31) / m.height);
  const near = nearbyInk(p, a.x * p.width, a.y * p.height, rx * p.width, ry * p.height);
  if (!near) return n;
  const pos = {x: near.x / p.width, y: near.y / p.height};
  return n.kind === "point" ? {...n, ...pos} : {...n, a: pos};
}

/** Reflow proposed lettering only. The artwork, all existing notes and
 * authored anchors are immutable. Coordinates are local paper units. */
export function fitCallouts(m: Plate, page: Size, proposals: PlateNote[], pixels?: Pixels, snap = true): PlateNote[] {
  if (!proposals.length) return [];
  const density = pixels && proposals.some((n) => "text" in n) ? darkness(m, pixels) : () => 0;
  const occupied: Box[] = [];
  const segments: Segment[] = [];
  function reserve(n: PlateNote) {
    if (n.hidden) return;
    const {label, grips: g} = plateGeometry(m, n);
    if (label) occupied.push(label);
    if (n.kind === "point") occupied.push({...g.a, width: n.size ?? 7, height: n.size ?? 7});
    if (n.kind === "leader" || n.kind === "line" || n.kind === "arrow") {
      if (g.via) segments.push([g.a, g.via], [g.via, g.b!]);
      else segments.push([g.a, g.b!]);
    }
  }
  m.notes.forEach(reserve);
  const proposed = proposals.map((n) => (snap && pixels ? snapTarget(m, n, pixels) : n));
  const targets = proposed.flatMap((n) =>
    n.kind === "leader" ? [onPage(m, n.a)] : n.kind === "point" ? [onPage(m, n)] : [],
  );
  function place(n: PlateNote): PlateNote {
    const label = plateGeometry(m, n).label;
    if (!label || !("text" in n)) return n;
    const size = label.size;
    const left = -m.x + label.width / 2 + size * 0.38,
      top = -m.y + label.height / 2 + size * 0.38;
    const right = page.width - m.x - label.width / 2 - size * 0.38,
      bottom = page.height - m.y - label.height / 2 - size * 0.38;
    const target = n.kind === "leader" ? onPage(m, n.a) : undefined;
    const score = (p: Point) => {
      const rect = {...label, ...p};
      let cost = distance(p, label) / size + Math.min(20, density(rect) * 92);
      if (p.x < left || p.x > right || p.y < top || p.y > bottom) cost += 1000;
      for (const box of occupied) if (collides(rect, box, size * 0.29)) cost += 120;
      for (const a of targets) if (collides(rect, {...a, width: 0, height: 0}, size * 0.39)) cost += 55;
      if (target) {
        cost += (distance(p, target) / size) * 0.12;
        for (const line of segments) if (crosses(target, p, line)) cost += 8;
      }
      return cost;
    };
    if (n.kind === "dimension") {
      const amount = n.offset ?? size * 1.24;
      const other = {...n, offset: -amount};
      return score(plateGeometry(m, other).label!) < score(label) ? other : n;
    }
    let best: Point = label,
      low = Infinity;
    function consider(x: number, y: number) {
      const p = {x: between(x, left, right), y: between(y, top, bottom)};
      const q = score(p);
      if (q < low) {
        low = q;
        best = p;
      }
    }
    consider(label.x, label.y);
    if (low > 0.2) {
      for (const r of [1.5, 2.6, 3.9, 5.4, 7.3])
        for (let i = 0; i < 16; i++) {
          const t = (i * Math.PI) / 8;
          consider(label.x + size * r * Math.cos(t), label.y + size * r * Math.sin(t));
          if (target)
            consider(
              target.x + (label.width / 2 + r * size) * Math.cos(t),
              target.y + (label.height / 2 + r * size) * Math.sin(t),
            );
        }
    }
    const q = onImage(m, best);
    return n.kind === "leader" ? {...n, b: q} : {...n, ...q};
  }
  return proposed.map((n) => {
    const next = place(n);
    reserve(next);
    return next;
  });
}
