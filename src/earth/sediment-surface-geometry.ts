import { t as tr } from "../i18n/index.js";
import {seeded} from "../graphics/seeded.js";
import {cellEdges} from "../graphics/surface-cells.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {point, limit, fix, xy} from "./sediment-block-geometry.js";
import type {SedimentSurfaceMark as Surface} from "./sediment-surface-types.js";

export const surfaceNames = {dish: "원형 용기", cracks: "건열 지표", ripples: "연흔 지표"};
export function surfaceLayout(m: Surface) {
  const {width: w, height: h} = m;
  const dish = m.kind === "dish",
    waves = m.kind === "ripples";
  const opening = dish ? limit(m.opening ?? Math.min(1, w / h), 0.05, 1) : 1;
  const top = Math.min(h * opening, w);
  const depth = h - top;
  const rim = limit(m.rim ?? w * 0.04, 0, w * 0.36);
  const cx = w / 2,
    cy = top / 2,
    radius = cx - rim,
    ry = (cy * radius) / cx;
  const level = m.fillLevel ?? 0.44;
  const base = cy + depth * 0.93;
  const surface = base - depth * level * 0.93;
  const spacing = m.spacing ?? w / (dish ? 3.05 : waves ? 12 : 8);
  const size = m.size ?? spacing * (dish ? 0.038 : 0.085);
  const angle = m.angle ?? (waves ? 54 : 0),
    r = (angle * Math.PI) / 180;
  const center = point(cx, dish ? surface : h / 2);
  const fs = m.fontSize ?? 20,
    sw = m.strokeWidth ?? 1.15;
  const xs = Math.cos(r),
    ys = Math.sin(r);
  const project = (p: Point) => {
    const a = p.x - 0.5,
      b = p.y - 0.5;
    return point(cx + (a * xs - b * ys) * radius * 2, surface + (a * ys + b * xs) * ry * 2);
  };
  const from = (p: Point) => {
    const a = (p.x - cx) / (2 * radius),
      b = (p.y - surface) / (2 * ry);
    return point(0.5 + a * xs + b * ys, 0.5 - a * ys + b * xs);
  };
  if (!Number.isFinite(w + h + spacing + size) || w > 1e6 || h > 1e6 || !(w > 0 && h > 0 && spacing > 0))
    throw RangeError(tr('관찰 면의 크기와 무늬 간격을 확인하세요.'));
  return {
    dish,
    waves,
    w,
    h,
    depth,
    top,
    opening,
    rim,
    cx,
    cy,
    radius,
    ry,
    base,
    surface,
    center,
    spacing,
    size,
    angle,
    r,
    xs,
    ys,
    level,
    fs,
    sw,
    project,
    from,
    seed: m.seed ?? 49,
    jitter: m.jitter ?? 0.76,
    phase: m.phase ?? 0,
    relief: m.relief ?? 0.58,
    azimuth: m.azimuth ?? 132,
    grain: m.grain ?? 0.52,
    tone: m.tone ?? (waves ? 0.48 : 0.65),
    caption: point(cx, h + fs * 0.83),
  };
}
export type SurfaceLayout = ReturnType<typeof surfaceLayout>;

export function dishSites(l: SurfaceLayout) {
  const n = limit(Math.round((2 * l.radius) / l.spacing), 2, 12);
  const rand = seeded(l.seed);
  return Array.from({length: n * n}, (_, i) => {
    const x = ((i % n) + 0.5 + (rand() - 0.5) * l.jitter * 0.94) / n;
    const y = (Math.floor(i / n) + 0.5 + (rand() - 0.5) * l.jitter * 0.94) / n;
    return point(fix(x), fix(y));
  });
}
export function inSample(p: Point) {
  return (p.x - 0.5) ** 2 + (p.y - 0.5) ** 2 <= 0.25 + 1e-10;
}

/** Clip a fissure in the unprojected disk. Both projections share the
 * same crack network, including its intersections with the front rim. */
export function diskClip(a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    den = dx * dx + dy * dy;
  if (!den) return;
  const x = a.x - 0.5,
    y = a.y - 0.5,
    dot = x * dx + y * dy;
  const disc = dot * dot - den * (x * x + y * y - 0.25);
  if (disc <= 0) return;
  const lo = Math.max(0, (-dot - Math.sqrt(disc)) / den),
    hi = Math.min(1, (-dot + Math.sqrt(disc)) / den);
  if (hi <= lo) return;
  const at = (t: number) => point(a.x + dx * t, a.y + dy * t);
  return {p: at(lo), q: at(hi)};
}
export function dishFissures(l: SurfaceLayout, sites = dishSites(l)) {
  const {edges} = cellEdges(1, 1, sites);
  const rand = seeded(l.seed + 73);
  const mouths: Point[] = [];
  const d = edges
    .flatMap(([a, b]) => {
      const cut = diskClip(a, b);
      if (!cut) return [];
      const {p, q} = cut;
      for (const v of [p, q]) {
        if (l.project(v).y > l.surface && Math.abs((v.x - 0.5) ** 2 + (v.y - 0.5) ** 2 - 0.25) < 1e-6)
          mouths.push(l.project(v));
      }
      const dx = q.x - p.x,
        dy = q.y - p.y;
      const n = limit(Math.ceil(Math.hypot(dx, dy) * 24), 1, 20);
      const pts = Array.from({length: n + 1}, (_, i) => {
        const d = i === 0 || i === n ? 0 : (rand() - 0.5) * l.jitter * 0.125;
        return xy(l.project(point(p.x + (dx * i) / n + d * dy, p.y + (dy * i) / n - d * dx)));
      });
      return ["M" + pts.join("L")];
    })
    .join("");
  return {mouths: mouths.sort((a, b) => a.x - b.x), d};
}

export function sideView(m: Surface, g = surfaceLayout(m)) {
  const p = m.profile;
  if (!p || !g.dish) return;
  const height = p.height ?? g.w * 0.43;
  const x = g.w + (p.gap ?? g.fs * 1.65),
    y = (g.h - height) * 0.5;
  return {
    x,
    y,
    g: surfaceLayout({...m, profile: undefined, height, opening: p.opening ?? 0.27, angle: g.angle + (p.angle ?? 0)}),
  };
}
