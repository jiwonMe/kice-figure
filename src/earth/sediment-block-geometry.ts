import { t as tr } from "../i18n/index.js";
import type {SedimentBlockMark, SedimentBed, SedimentKind} from "./sediment-block-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";

export const structureTitles: Record<SedimentKind, string> = {
  graded: "점이 층리",
  cross: "사층리",
  ripples: "연흔",
  cracks: "건열",
  lamination: "평행 층리",
  plain: "무늬 없음",
};
export const limit = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
export const fix = (n: number) => Math.round(n * 1000) / 1000;
export const xy = (q: Point) => fix(q.x) + "," + fix(q.y);
export const polygon = (q: Point[]) => "M" + q.map(xy).join("L") + "Z";
export const point = (x: number, y: number) => ({x, y});
const black = "#191919";
const light = "#e6e6e6";
const shade = "#cdcdcd";
const pitches: Record<SedimentKind, number> = {
  graded: 0.235,
  cross: 0.58,
  ripples: 0.43,
  cracks: 0.58,
  lamination: 0.16,
  plain: 0.5,
};

export function bedStyle(b: SedimentBed, sw: number) {
  const h = b.height;
  const spacing = b.spacing ?? h * pitches[b.kind];
  const relief = Math.min(h, b.relief ?? h * (b.kind === "cracks" ? 0.54 : 0.145));
  const rows = b.rows ?? (b.kind === "graded" ? 7 : b.kind === "ripples" ? 2 : b.kind === "lamination" ? 6 : 0);
  const rowGap = b.rowGap ?? h / (rows + 1);
  const level =
    b.level ??
    (b.kind === "ripples" ? Math.max(0, (rowGap - relief * 0.5) / h) : b.kind === "lamination" ? 1 / (rows + 1) : 0);
  const offset = (((b.offset ?? spacing * 0.55) % spacing) + spacing) % spacing;
  return {
    spacing,
    relief,
    rows,
    rowGap,
    level,
    offset,
    run: b.run ?? h * 1.65,
    curvature: b.curvature ?? 0.8,
    size: b.size ?? (b.kind === "graded" ? spacing * 0.96 : spacing * 0.21),
    seed: b.seed ?? 17,
    jitter: b.jitter ?? 0.68,
    sw: b.strokeWidth ?? sw * 0.68,
    fill: b.fill ?? (b.kind === "cross" ? "#d9d9d9" : b.kind === "cracks" ? "#ccc" : light),
    sideFill: b.sideFill ?? (b.kind === "cracks" ? "#bbb" : shade),
    featureFill: b.featureFill ?? (b.kind === "cracks" ? "#454545" : "#bdbdbd"),
  };
}

export function blockGeometry(m: SedimentBlockMark) {
  const width = m.width,
    depth = m.depth ?? 0,
    rise = m.rise ?? depth;
  const span = Math.hypot(depth, rise);
  const sw = m.strokeWidth ?? 1.28,
    fs = m.fontSize ?? 21;
  const front = (x: number, y: number) => point(x, y);
  const side = (x: number, y: number) =>
    span ? point(width + (x * depth) / span, y - (x * rise) / span) : point(width, y);
  const top = (x: number, y: number) =>
    span ? point(x + (y * (depth + (width - x) * (m.taper ?? 0))) / span, (-y * rise) / span) : point(x, 0);
  const cap = polygon([point(0, 0), point(width, 0), top(width, span), top(0, span)]);
  if (!m.beds.length || m.beds.length > 32) throw RangeError(tr('퇴적층은 1개에서 32개까지 구성할 수 있습니다.'));
  let height = 0,
    budget = 0;
  const ids = new Set<string>();
  const layers = m.beds.map((bed, i) => {
    if (ids.has(bed.id)) throw Error(tr('퇴적층 이름이 겹칩니다. {0}', bed.id));
    ids.add(bed.id);
    const y = height,
      h = bed.height,
      style = bedStyle(bed, sw);
    if (h <= 0 || style.spacing <= 0 || !Number.isFinite(style.spacing))
      throw RangeError(tr('층 두께와 무늬 간격은 양수로 입력하세요.'));
    if (["graded", "ripples"].includes(bed.kind))
      budget += (Math.ceil((width + span) / style.spacing) + 6) * style.rows;
    if (budget > 18000) throw RangeError(tr('퇴적 구조 무늬가 너무 많습니다. 간격을 넓히거나 줄 수를 줄여 주세요.'));
    const y2 = (height += h);
    const face = polygon([point(0, y), point(width, y), point(width, y2), point(0, y2)]);
    const wall = polygon([point(width, y), side(span, y), side(span, y2), point(width, y2)]);
    const edge = point(width, y2);
    const center = point(width / 2, y + h * 0.5);
    const label = point(width + depth + fs * 0.55, center.y - rise * 0.5);
    const stroke = bed.stroke ?? m.stroke ?? black;
    return {bed, i, y, h, y2, style, stroke, face, wall, edge, center, label};
  });
  if (!Number.isFinite(width + height + depth + rise) || Math.max(width, height, depth, rise) > 1e6)
    throw Error(tr('퇴적 단면의 크기를 확인하세요.'));
  return {
    width,
    height,
    depth,
    rise,
    span,
    sw,
    fs,
    front,
    side,
    top,
    layers,
    cap,
    stroke: m.stroke ?? black,
    caption: point((width + depth) / 2, height + fs * 1.1),
  };
}
export type BlockGeometry = ReturnType<typeof blockGeometry>;
export type BedLayout = BlockGeometry["layers"][number];
export type Project = (x: number, y: number) => Point;

/** Enumerate finite stations with a guard before allocating paths. */
export function repeatAt(lo: number, hi: number, spacing: number, offset: number, max = 640) {
  const k = Math.ceil((lo - offset) / spacing);
  const count = Math.floor((hi - offset) / spacing) - k + 1;
  if (!Number.isSafeInteger(k) || !Number.isSafeInteger(count) || spacing <= 0 || count > max)
    throw Error(tr('무늬 간격을 더 넓혀 주세요.'));
  return Array.from({length: Math.max(0, count)}, (_, i) => offset + (k + i) * spacing);
}

/** Foresets are quadratic arcs. Their traces on the top and side faces are
 * computed from the same endpoints and wall intersection, so they stay
 * connected when the user changes projection or reverses deposition. */
export function foresets(g: BlockGeometry, layer: BedLayout) {
  const {width: w, top, side, span} = g;
  const {
    bed,
    y,
    h,
    y2,
    style: {spacing, offset, run, curvature: c},
  } = layer;
  const a = (1 - c) / 2;
  const xs = bed.starts ?? repeatAt(-Math.max(0, run), w - Math.min(0, run), spacing, offset);
  const traces = xs.flatMap((x, i) => {
    const end = x + run;
    if (Math.min(x, end) > w || Math.max(x, end) < 0) return [];
    const ctrl = point(x + run * a, y + h * (1 - a));
    const at = (t: number) => point(x + run * t * (1 - c + c * t), y + h * t * (1 + c - c * t));
    const curve = "M" + xy(point(x, y)) + "Q" + xy(ctrl) + " " + xy(point(end, y2));
    const cap = x >= 0 && x <= w ? "M" + xy(top(x, 0)) + "L" + xy(top(x, span)) : "";
    const ratio = run ? (w - x) / run : -1;
    let wall = "";
    if (ratio >= 0 && ratio <= 1) {
      const t =
        c < 0.000001 ? ratio : ratio === 0 ? 0 : (2 * ratio) / (1 - c + Math.sqrt((1 - c) ** 2 + 4 * c * ratio));
      const hit = at(t).y;
      wall = "M" + xy(side(0, hit)) + "L" + xy(side(span, hit));
    }
    return [{i, x, end, ctrl, curve, cap, wall, mid: at(0.5)}];
  });
  return traces;
}

export function rippleTraces(g: BlockGeometry, layer: BedLayout) {
  const {width: w, span, front, side} = g;
  const {
    y,
    h,
    style: {spacing, offset, level, rows, rowGap, relief},
  } = layer;
  const rate = layer.bed.sideRate ?? 0.32;
  const stations = repeatAt(-spacing, w + span * rate, spacing, offset);
  if (stations.length * rows > 7500) throw Error(tr('연흔 수가 많습니다. 간격을 더 넓혀 주세요.'));
  const face: string[] = [],
    wall: string[] = [];
  for (let j = 0; j < rows; j++) {
    const v = y + h * level + j * rowGap;
    if (v >= y + h) break;
    for (const x of stations) {
      function curve(at: Project, u: number) {
        return "M" + xy(at(u, v)) + "Q" + xy(at(u + spacing * 0.5, v + 2 * relief)) + " " + xy(at(u + spacing, v));
      }
      if (x <= w) face.push(curve(front, x));
      if (span && x + spacing >= w && x <= w + span * rate) {
        // Restrict the quadratic to the visible part. The section is
        // continuous at the corner even for a parallel (zero rate) trace.
        const a = rate > 0 ? limit((x - w) / rate, 0, span) : 0;
        const b = rate > 0 ? limit((x + spacing - w) / rate, 0, span) : span;
        if (a >= b || (!rate && x + spacing === w)) continue;
        const t = (w + a * rate - x) / spacing,
          u = (w + b * rate - x) / spacing;
        const va = v + 4 * relief * t * (1 - t),
          vb = v + 4 * relief * u * (1 - u);
        const ctrl = side((a + b) / 2, va + 2 * relief * (u - t) * (1 - 2 * t));
        wall.push("M" + xy(side(a, va)) + "Q" + xy(ctrl) + " " + xy(side(b, vb)));
      }
    }
  }
  return {face: face.join(""), wall: wall.join("")};
}
