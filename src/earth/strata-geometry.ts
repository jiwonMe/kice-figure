import { t as tr } from "../i18n/index.js";
import {faultGeometry, type FaultLayout} from "./strata-fault.js";
import type {Horizon, Intrusion, RockFragment, StrataMark} from "./strata-types.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {curvePath, type CurveKnot} from "../graphics/cubic.js";
import {seeded} from "../graphics/seeded.js";

const point = (x: number, y: number) => ({x, y});
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const sort = (a: number, b: number) => a - b;
function span(knots: Point[], x: number) {
  let i = 0,
    j = knots.length - 1;
  while (j - i > 1) {
    const k = (i + j) >> 1;
    if (knots[k].x > x) j = k;
    else i = k;
  }
  return i;
}
function cubic(a: number, b: number, u: number, v: number, t: number) {
  const h = 1 - t;
  return h * h * h * a + 3 * t * h * h * u + 3 * t * t * h * v + t * t * t * b;
}
function extrema(a: number, b: number, u: number, v: number) {
  const A = -a + 3 * u - 3 * v + b,
    B = 2 * (a - 2 * u + v),
    C = u - a;
  if (Math.abs(A) < 1e-10) return Math.abs(B) < 1e-10 ? [] : [-C / B];
  const h = B * B - 4 * A * C;
  return h < 0 ? [] : [(-B - Math.sqrt(h)) / (2 * A), (-B + Math.sqrt(h)) / (2 * A)];
}

/** Each contact is one monotone-in-x chain. Cubic x is linear in t, so
 * inserts, intersection tests and snapped labels can use the same evaluator. */
export function horizonLayout(profile: Horizon, width: number) {
  const controls = [point(0, profile.y), ...(profile.points ?? []), point(width, profile.endY ?? profile.y)];
  if (controls.length > 1026 || controls.some((p, i) => i && p.x - controls[i - 1].x < 1e-7))
    throw Error(tr('경계점은 왼쪽부터 단면 너비 안에 차례로 놓아 주세요.'));
  const slopes = controls.slice(1).map((q, i) => (q.y - controls[i].y) / (q.x - controls[i].x));
  const tangents = controls.map((_, i) => {
    const a = slopes[i - 1] ?? slopes[0],
      b = slopes[i] ?? slopes[i - 1];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  const wave = profile.amplitude ?? 0,
    period = profile.wavelength ?? width / 8,
    freq = wave ? (2 * Math.PI) / period : 0,
    phase = profile.phase ?? 0;
  if (wave && width / period > 256) throw Error(tr('굴곡 간격을 더 넓게 설정해 주세요.'));
  const smooth = profile.smooth !== false && controls.length > 2;
  function evaluate(i: number, x: number) {
    const a = controls[i],
      b = controls[i + 1],
      dx = b.x - a.x,
      t = (x - a.x) / dx,
      h = 1 - t;
    const l = smooth ? tangents[i] : slopes[i],
      r = smooth ? tangents[i + 1] : slopes[i];
    const u = a.y + (dx * l) / 3,
      v = b.y - (dx * r) / 3;
    return {
      y: cubic(a.y, b.y, u, v, t) + wave * Math.sin((x + phase) * freq),
      slope: l * h * h + r * t * t + (6 * h * t * (v - u)) / dx + wave * freq * Math.cos((x + phase) * freq),
    };
  }
  const knots: CurveKnot[] = [];
  for (let i = 0; i < controls.length - 1; i++) {
    const a = controls[i],
      b = controls[i + 1];
    const pieces = wave ? Math.max(1, Math.ceil((4 * (b.x - a.x)) / period)) : 1;
    let p = evaluate(i, a.x);
    if (!knots.length) knots.push(point(a.x, p.y));
    for (let j = 1; j <= pieces; j++) {
      const x = j === pieces ? b.x : a.x + ((b.x - a.x) * j) / pieces;
      const q = evaluate(i, x),
        next: CurveKnot = point(x, q.y),
        last = knots.at(-1)!;
      if (wave || smooth) {
        const h = (x - last.x) / 3;
        last.out = point(h, h * p.slope);
        next.in = point(-h, -h * q.slope);
      }
      knots.push(next);
      p = q;
    }
  }
  function sample(x: number, left = false) {
    const j = span(knots, x),
      i = j > 0 && left && knots[j].x === x ? j - 1 : j;
    const a = knots[i],
      b = knots[i + 1],
      dx = b.x - a.x,
      t = clamp((x - a.x) / dx, 0, 1),
      h = 1 - t;
    if (!a.out || !b.in) return {y: a.y + (b.y - a.y) * t, slope: (b.y - a.y) / dx};
    const u = a.y + a.out.y,
      v = b.y + b.in.y;
    return {y: cubic(a.y, b.y, u, v, t), slope: (3 * (h * h * a.out.y + 2 * h * t * (v - u) - t * t * b.in.y)) / dx};
  }
  const at = (x: number) => sample(x).y;
  const baseline = (x: number) => at(x) - wave * Math.sin((x + phase) * freq);
  const reverse = knots
    .slice()
    .reverse()
    .map((q) => ({x: q.x, y: q.y, in: q.out, out: q.in}));
  const range = knots.flatMap((k) => [k.y, k.y + (k.in?.y ?? 0), k.y + (k.out?.y ?? 0)]);
  return {
    profile,
    controls,
    knots,
    d: curvePath(knots),
    back: curvePath(reverse).slice(1),
    at,
    baseline,
    sample,
    lo: Math.min(...range),
    hi: Math.max(...range),
  };
}

export type HorizonLayout = ReturnType<typeof horizonLayout>;

/** The difference on each common interval is itself a cubic. Check its
 * stationary points too: checking only knots can miss narrow overlaps. */
export function bedThickness(roof: HorizonLayout, floor: HorizonLayout) {
  const xs = [...new Set([...roof.knots, ...floor.knots].map((q) => q.x))].sort(sort);
  const diff = (x: number, left = false) => {
    const a = roof.sample(x, left),
      b = floor.sample(x, left);
    return {y: b.y - a.y, slope: b.slope - a.slope};
  };
  let min = Infinity,
    max = -Infinity;
  for (let i = 1; i < xs.length; i++) {
    const a = diff(xs[i - 1]),
      b = diff(xs[i], true),
      h = (xs[i] - xs[i - 1]) / 3;
    const u = a.y + h * a.slope,
      v = b.y - h * b.slope;
    min = Math.min(min, a.y, b.y);
    max = Math.max(max, a.y, b.y);
    for (const t of extrema(a.y, b.y, u, v)) {
      if (t <= 0 || t >= 1) continue;
      const y = cubic(a.y, b.y, u, v, t);
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  }
  return {min, max};
}

export function fragmentLayout(f: RockFragment) {
  const rng = seeded(f.seed ?? 23),
    jitter = f.roughness ?? 0.33,
    rx = f.width / 2,
    ry = f.height / 2,
    theta = ((f.angle ?? 0) * Math.PI) / 180,
    c = Math.cos(theta),
    s = Math.sin(theta);
  const local = (x: number, y: number) => point(f.x + c * x + s * y, f.y - s * x + c * y);
  const nodes = Array.from({length: 12}, (_, i) => {
    const t = (i * Math.PI) / 6,
      r = 1 - jitter * rng() * 0.7;
    return local(rx * r * Math.cos(t), ry * r * Math.sin(t));
  });
  const knots = nodes.map((p, i) => {
    const a = nodes[(i + 11) % 12],
      b = nodes[(i + 1) % 12];
    const dx = (b.x - a.x) / 6,
      dy = (b.y - a.y) / 6;
    return {...p, in: point(-dx, -dy), out: point(dx, dy)};
  });
  return {f, local, rx, ry, d: curvePath([...knots, knots[0]]) + "Z"};
}

/** Use center and thickness as independent splines so positive thickness
 * stays positive, even at a very narrow neck or along a sharp bend. */
function intrusionLayout(m: StrataMark, spec: Intrusion, contacts: HorizonLayout[], fault?: FaultLayout) {
  const cut = spec.faulted ? fault : undefined;
  const first = cut?.first ?? m.beds.findIndex((v) => v.id === spec.first);
  const last = cut?.last ?? m.beds.findIndex((v) => v.id === spec.last);
  if (first < 0 || last < first) throw Error(tr('관입한 지층의 순서를 확인해 주세요.'));
  const top = contacts[first],
    bottom = contacts[last + 1],
    samples = spec.sections;
  if (
    samples[0].at !== 0 ||
    samples.at(-1)!.at !== 1 ||
    samples.some((q) => q.width <= 0 || q.center < 0 || q.center > m.width)
  )
    throw Error(tr('암맥 위쪽은 0%, 아래쪽은 100%이며 중심은 단면 안에 있어야 합니다.'));
  const level = (i: number, x: number) => (cut ? undefined : fault?.contactAt(i, x)?.y) ?? contacts[i].at(x);
  const y = level(first, samples[0].center),
    endY = level(last + 1, samples.at(-1)!.center),
    height = endY - y;
  if (height < 0.001) throw Error(tr('암맥의 아래쪽을 시작점보다 낮게 놓아 주세요.'));
  const profile = (key: "center" | "width") =>
    horizonLayout(
      {
        y: samples[0][key],
        endY: samples.at(-1)![key],
        smooth: spec.smooth,
        points: samples.slice(1, -1).map((v) => point(v.at * height, v[key])),
      },
      height,
    );
  const axis = profile("center"),
    span = profile("width");
  const at = (u: number) => ({at: u, center: axis.at(u * height), width: span.at(u * height), y: y + u * height});
  const center = point(axis.at(height / 2), y + height / 2);
  const clip = top.d + "L" + bottom.back + "Z";
  const margin = cut ? 0 : Math.abs(fault?.dy ?? 0);
  function edge(side: number, offset: number): CurveKnot[] {
    const list = axis.knots.map((k, index) => {
      const w = span.knots[index];
      const q: CurveKnot = point(k.y + (side * w.y) / 2, k.x + y + offset);
      if (k.in && w.in) q.in = point(k.in.y + (side * w.in.y) / 2, k.in.x);
      if (k.out && w.out) q.out = point(k.out.y + (side * w.out.y) / 2, k.out.x);
      return q;
    });
    return [
      point(list[0].x, Math.min(top.lo - margin, y + offset) - 1),
      ...list,
      point(list.at(-1)!.x, Math.max(bottom.hi + margin, endY + offset) + 1),
    ];
  }
  function side(offset: number, mask: string, outer?: string) {
    const run = offset && cut ? cut.dx : 0;
    const translate = (q: CurveKnot) => ({...q, x: q.x + run});
    const left = edge(-1, offset).map(translate),
      right = edge(1, offset).map(translate);
    const reverse = right
      .slice()
      .reverse()
      .map((k) => ({...k, in: k.out, out: k.in}));
    const d = curvePath(left) + "L" + curvePath(reverse).slice(1) + "Z";
    return {d, clip: mask, outer, stroke: curvePath(left) + curvePath(right), offset, run};
  }
  const faces =
    cut && cut.dy
      ? [side(0, cut.left), side(cut.dy, cut.right)]
      : fault
        ? fault.bands(first, last).map(({d, clip}) => side(0, d, clip))
        : [side(0, clip)];
  const dx = Math.max(...samples.map((v) => Math.abs(v.center - center.x) + v.width / 2));
  const radius = Math.hypot(dx, Math.max(center.y - top.lo, bottom.hi - center.y) + Math.abs(fault?.dy ?? 0));
  const displayed = (x: number, y: number) => {
    if (!cut?.dy || !cut.rightOf({x, y})) return point(x, y);
    const moved = x + cut.dx;
    return point(moved, clamp(y + cut.dy, top.at(moved), bottom.at(moved)));
  };
  return {
    spec,
    first,
    last,
    top,
    bottom,
    faces,
    center,
    radius,
    at,
    displayed,
    anchor: displayed(center.x, center.y),
    height,
    y,
    endY,
    spine: curvePath(edge(0, 0).slice(1, -1)),
  };
}

export function strataLayout(m: StrataMark) {
  const {width, beds} = m,
    fs = m.fontSize ?? 20,
    sw = m.strokeWidth ?? 1.18;
  if (!beds.length || new Set(beds.map((b) => b.id)).size !== beds.length)
    throw Error(tr('각 지층에 서로 다른 이름이 필요합니다.'));
  const contacts = [m.surface ?? {y: 0}, ...beds.map((b) => b.bottom)].map((h) => horizonLayout(h, width));
  const fault = faultGeometry(m, contacts);
  const sections = beds.map((bed, i) => {
    const top = contacts[i],
      bottom = contacts[i + 1];
    const thickness = bedThickness(top, bottom);
    if (thickness.min < -1e-6 || thickness.max < 1e-6)
      throw Error(tr('{0}의 위아래 경계가 겹칩니다.', (bed.title ?? bed.id)));
    const d = top.d + "L" + bottom.back + "Z";
    const center = point(width / 2, (top.baseline(width / 2) + bottom.baseline(width / 2)) / 2);
    const origin = point(width / 2, (top.profile.y + bottom.profile.y) / 2);
    const radius = Math.hypot(width / 2, Math.max(origin.y - top.lo, bottom.hi - origin.y));
    const faces = fault?.faces(i) ?? [{d, offset: 0, clip: undefined}];
    if (fault && i >= fault.first && i <= fault.last && fault.rightOf(center)) {
      const moved = center.y + fault.dy;
      center.y = Math.max(fault.top.at(center.x), Math.min(fault.bottom.at(center.x), moved));
    }
    return {bed, top, bottom, thickness, d, center, origin, radius, faces};
  });
  const fragments = m.fragments ?? [];
  if (new Set(fragments.map((f) => f.id)).size !== fragments.length) throw Error(tr('암편 이름이 중복됩니다.'));
  const pieces = fragments.map((f) => {
    const source = sections.find((s) => s.bed.id === f.source);
    if (!source) throw Error(tr('암편의 원래 지층을 지정해 주세요.'));
    return {...fragmentLayout(f), source};
  });
  const first = contacts[0],
    last = contacts.at(-1)!;
  const outline = first.d + "L" + last.back + "Z";
  const sides =
    "M0," + first.at(0) + "L0," + last.at(0) + "M" + width + "," + first.at(width) + "L" + width + "," + last.at(width);
  const lines = contacts.map((c, i) => fault?.edges(i) ?? [{d: c.d, offset: 0, clip: undefined}]);
  const bodies = (m.intrusions ?? []).map((spec) => {
    const body = intrusionLayout(m, spec, contacts, fault);
    const source = spec.joinTop ? sections[body.first - 1] : undefined;
    return {...body, source};
  });
  if (new Set(bodies.map((v) => v.spec.id)).size !== bodies.length) throw Error(tr('암맥 이름이 중복됩니다.'));
  return {contacts, sections, pieces, bodies, outline, sides, fs, sw, width, fault, lines};
}
