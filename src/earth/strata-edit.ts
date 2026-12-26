import { t as tr } from "../i18n/index.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import type {StrataMark as Mark, Horizon, RockFragment} from "./strata-types.js";
import {strataLayout, horizonLayout, bedThickness} from "./strata-geometry.js";
import {nextId} from "../science-edit.js";

const round = (v: number) => +v.toFixed(4);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const point = (x: number, y: number) => ({x: round(x), y: round(y)});

export function draftStrata(
  x: number,
  y: number,
  dx: number,
  dy: number,
  fontSize = 20,
  strokeWidth = 1.18,
  count = 1,
): Mark {
  if (Math.hypot(dx, dy) < 2) {
    dx = fontSize * 11;
    dy = fontSize * 7;
    x -= dx / 2;
    y -= dy / 2;
  }
  const height = Math.max(6, Math.abs(dy)),
    n = clamp(Math.round(count), 1, 32);
  return {
    type: "strata",
    ...point(Math.min(x, x + dx), Math.min(y, y + dy)),
    width: round(Math.max(6, Math.abs(dx))),
    fontSize,
    strokeWidth,
    beds: Array.from({length: n}, (_, i) => ({id: "B" + (i + 1), bottom: {y: round((height * (i + 1)) / n)}})),
  };
}
export function makeStrata(x: number, y: number, unit = 1): Mark {
  const m = draftStrata(x - 116 * unit, y - 92 * unit, 232 * unit, 184 * unit, 19 * unit, 1.2 * unit, 3);
  m.beds[0].pattern = {kind: "brick", spacing: 10 * unit, size: unit};
  m.beds[1].pattern = {kind: "hatch", spacing: 7 * unit, size: unit, angle: 0};
  m.beds[1].fill = "#cccccc";
  m.beds[1].bottom = {y: 119 * unit, endY: 139 * unit, amplitude: 2.3 * unit, wavelength: 28 * unit};
  m.beds[2].pattern = {kind: "crosses", spacing: 12 * unit, size: unit};
  return m;
}

export function strataPart(m: Mark, key: string) {
  const index = (prefix: string) =>
    key.startsWith(prefix + ":") ? m.beds.findIndex((b) => b.id === key.slice(prefix.length + 1)) : -1;
  for (const kind of ["intrusions", "texture"] as const)
    if (key.startsWith(kind + ":")) {
      const i = m.intrusions?.findIndex((v) => v.id === key.slice(kind.length + 1)) ?? -1;
      if (i >= 0 && (kind !== "texture" || m.intrusions![i].pattern)) return {kind, i, j: 0} as const;
    }
  const handle = /^station:(\d+):(\d+)$/.exec(key);
  if (handle && m.intrusions?.[+handle[1]]?.sections[+handle[2]])
    return {kind: "station", i: +handle[1], j: +handle[2]} as const;
  if (key === "fault" && m.fault)
    return {
      kind: "fault",
      i: m.beds.findIndex((b) => b.id === m.fault!.first),
      j: m.beds.findIndex((b) => b.id === m.fault!.last),
    } as const;
  if (key === "strata") return {kind: "strata", i: 0, j: 0} as const;
  const i = index("beds");
  if (i >= 0) return {kind: "beds", i, j: 0} as const;
  const p = index("pattern");
  if (p >= 0 && m.beds[p].pattern) return {kind: "pattern", i: p, j: 0} as const;
  const id = /^contact:(\d+)(?::(\d+))?$/.exec(key);
  if (id && +id[1] <= m.beds.length) {
    const i = +id[1];
    if (!id[2]) return {kind: "contact", i, j: 0} as const;
    if (contactAt(m, i).points?.[+id[2]]) return {kind: "point", i, j: +id[2]} as const;
  }
  if (key.startsWith("fragments:")) {
    const j = m.fragments?.findIndex((f) => f.id === key.slice(10)) ?? -1;
    if (j >= 0) return {kind: "fragments", i: m.beds.findIndex((b) => b.id === m.fragments![j].source), j} as const;
  }
}

export const contactAt = (m: Mark, i: number): Horizon => (i ? m.beds[i - 1].bottom : (m.surface ?? {y: 0}));
export function replaceContact(m: Mark, i: number, h: Horizon): Mark {
  if (!i) return {...m, surface: h};
  const beds = m.beds.slice();
  beds[i - 1] = {...beds[i - 1], bottom: h};
  return {...m, beds};
}
export function movedContact(h: Horizon, dy: number): Horizon {
  return {
    ...h,
    y: round(h.y + dy),
    ...(h.endY === undefined ? {} : {endY: round(h.endY + dy)}),
    ...(h.points ? {points: h.points.map((q) => point(q.x, q.y + dy))} : {}),
  };
}

export function changeContact(m: Mark, i: number, edit: (h: Horizon, t: number) => Horizon): Mark {
  const h = contactAt(m, i);
  const above = i > 0 ? horizonLayout(contactAt(m, i - 1), m.width) : undefined;
  const below = i < m.beds.length ? horizonLayout(contactAt(m, i + 1), m.width) : undefined;
  function usable(v: Horizon) {
    const check = (d: {min: number; max: number}) => d.min >= -1e-7 && d.max >= 1e-4;
    const here = horizonLayout(v, m.width);
    return (!above || check(bedThickness(above, here))) && (!below || check(bedThickness(here, below)));
  }
  let next = edit(h, 1);
  if (!usable(next)) {
    let lo = 0,
      hi = 1;
    next = h;
    for (let n = 0; n < 18; n++) {
      const mid = (lo + hi) / 2,
        q = edit(h, mid);
      if (usable(q)) {
        next = q;
        lo = mid;
      } else hi = mid;
    }
  }
  return replaceContact(m, i, next);
}
export function moveBoundaryPoint(m: Mark, i: number, j: number, dx: number, dy: number) {
  const h = contactAt(m, i),
    line = horizonLayout(h, m.width),
    k = j + 1;
  const at = line.controls[k],
    left = line.controls[k - 1],
    right = line.controls[k + 1];
  return changeContact(m, i, (v, t) => {
    const y = round(at.y + t * dy);
    if (!left) return {...v, endY: v.endY ?? v.y, y};
    if (!right) return {...v, endY: y};
    const inset = Math.min(0.2, (at.x - left.x) / 2, (right.x - at.x) / 2);
    const x = clamp(at.x + t * dx, left.x + inset, right.x - inset);
    const points = v.points!.slice();
    points[j] = point(
      x,
      line.at(at.x) +
        t * dy -
        (v.amplitude ?? 0) * Math.sin((2 * Math.PI * (x + (v.phase ?? 0))) / (v.wavelength ?? m.width / 8)),
    );
    return {...v, points};
  });
}
export function splitContact(m: Mark, i: number, x: number) {
  const h = contactAt(m, i),
    line = horizonLayout(h, m.width);
  const points = h.points?.slice() ?? [];
  if (points.length >= 1024 || line.controls.some((v) => Math.abs(v.x - x) < 0.001) || x <= 0 || x >= m.width) return;
  const j = points.filter((p) => p.x < x).length;
  points.splice(j, 0, point(x, line.baseline(x)));
  const next = replaceContact(m, i, {...h, points});
  try {
    strataLayout(next);
  } catch {
    return;
  }
  return {key: "contact:" + i + ":" + j, next};
}
export function splitBed(m: Mark, i: number, x: number, y: number, shift = false) {
  const {sections} = strataLayout(m),
    {bed, top, bottom} = sections[i],
    w = m.width;
  const a = top.at(x),
    b = bottom.at(x);
  if (y - a < 0.001 || b - y < 0.001) return;
  const t = (y - a) / (b - a);
  const at = (v: number) => round(top.at(v) * (1 - t) + bottom.at(v) * t);
  const follow = (): Horizon => {
    const xs = [...new Set([...top.controls, ...bottom.controls].map((q) => q.x))].sort((a, b) => a - b);
    const h: Horizon = {y: at(0)};
    if (h.y !== at(w)) h.endY = at(w);
    if (xs.length > 2) h.points = xs.slice(1, -1).map((v) => point(v, at(v)));
    return h;
  };
  const id = nextId(m.beds, "B");
  for (const h of shift ? [follow()] : [{y: round(y)}, follow()]) {
    const beds = m.beds.slice();
    beds.splice(i, 1, {...bed, bottom: h}, {id, bottom: bed.bottom});
    const next = {
      ...m,
      beds,
      ...(m.fault?.last === bed.id && {fault: {...m.fault, last: id}}),
      ...(m.intrusions && {intrusions: m.intrusions.map((b) => (b.last === bed.id ? {...b, last: id} : b))}),
    };
    try {
      strataLayout(next);
      return {key: "contact:" + (i + 1), next};
    } catch {
      continue;
    }
  }
}
export function resizeSection(m: Mark, width: number) {
  const scale = width / m.width;
  function adjust(h: Horizon): Horizon {
    return {
      ...h,
      ...(h.points && {points: h.points.map((v) => ({...v, x: v.x * scale}))}),
      ...(h.wavelength && {wavelength: h.wavelength * scale}),
      ...(h.phase && {phase: h.phase * scale}),
    };
  }
  return {
    ...m,
    width,
    ...(m.surface && {surface: adjust(m.surface)}),
    ...(m.fault && {fault: {...m.fault, startX: m.fault.startX * scale, endX: m.fault.endX * scale}}),
    ...(m.intrusions && {
      intrusions: m.intrusions.map((b) => ({
        ...b,
        sections: b.sections.map((q) => ({...q, center: q.center * scale, width: q.width * scale})),
      })),
    }),
    beds: m.beds.map((b) => ({...b, bottom: adjust(b.bottom)})),
    ...(m.fragments && {fragments: m.fragments.map((f) => ({...f, x: f.x * scale}))}),
  };
}

export function addFragment(m: Mark, source: string, p: Point, width: number, height: number, angle = 0) {
  const id = nextId(m.fragments ?? [], "F");
  const f: RockFragment = {
    id,
    source,
    ...point(p.x, p.y),
    width: round(width),
    height: round(height),
    angle: round(angle),
    seed: Number(id.slice(1)) * 17,
  };
  return {key: "fragments:" + id, next: {...m, fragments: [...(m.fragments ?? []), f]}};
}
export function removeStrataPart(m: Mark, key: string): Mark {
  const part = strataPart(m, key);
  if (!part) return m;
  const {i, j, kind} = part;
  let next = structuredClone(m);
  if (kind === "intrusions") next.intrusions!.splice(i, 1);
  else if (kind === "texture") delete next.intrusions![i].pattern;
  else if (kind === "station" && j > 0 && j < next.intrusions![i].sections.length - 1)
    next.intrusions![i].sections.splice(j, 1);
  else if (kind === "fault") {
    for (const b of next.intrusions ?? [])
      if (b.faulted) {
        b.first = next.fault!.first;
        b.last = next.fault!.last;
        delete b.faulted;
      }
    delete next.fault;
  } else if (kind === "pattern") delete next.beds[i].pattern;
  else if (kind === "fragments") next.fragments!.splice(j, 1);
  else if (kind === "point") contactAt(next, i).points!.splice(j, 1);
  else if (kind === "contact" && i > 0 && i < m.beds.length) {
    next.beds[i - 1].bottom = next.beds[i].bottom;
    const [removed] = next.beds.splice(i, 1);
    for (const f of next.fragments ?? []) if (f.source === removed.id) f.source = next.beds[i - 1].id;
  } else if (kind === "beds" && m.beds.length > 1) {
    if (i) next.beds[i - 1].bottom = next.beds[i].bottom;
    const [removed] = next.beds.splice(i, 1);
    for (const f of next.fragments ?? []) if (f.source === removed.id) f.source = next.beds[Math.max(0, i - 1)].id;
  } else return m;
  if (kind === "beds" || kind === "contact") {
    const ref = next.beds[Math.max(0, i - 1)].id;
    for (const piece of [...(next.intrusions ?? []), ...(next.fault ? [next.fault] : [])]) {
      if (!next.beds.some((b) => b.id === piece.first)) piece.first = ref;
      if (!next.beds.some((b) => b.id === piece.last)) piece.last = ref;
    }
  }
  try {
    strataLayout(next);
    return next;
  } catch {
    return m;
  }
}

const rocks = {
  석회암: {kind: "brick", step: 0.4, fill: "white"},
  셰일: {kind: "hatch", step: 0.34, fill: "#c6c6c6"},
  사암: {kind: "dots", step: 0.34, fill: "white"},
  화강암: {kind: "crosses", step: 0.58, fill: "white"},
  화산암: {kind: "chevron", step: 0.55, fill: "#e5e5e5"},
  역암: {kind: "pebbles", step: 0.42, fill: "#dadada"},
} as const;
export type RockName = keyof typeof rocks;
export const rockNames = Object.keys(rocks) as RockName[];
export function bedStyle(m: Mark, i: number, name: RockName) {
  const {kind, step, fill} = rocks[name],
    fs = m.fontSize ?? 20;
  const section = strataLayout(m).sections[i];
  const spacing = round(Math.max(fs * step, section.radius / 176));
  const size = round((m.strokeWidth ?? 1.18) * (kind === "dots" ? 0.79 : 0.78));
  const next = structuredClone(m);
  const b = next.beds[i],
    old = b.title;
  b.title = name;
  b.fill = fill;
  b.pattern = {kind, spacing, size, ...(kind === "hatch" && {angle: 0})};
  if (b.label && b.label.text === old) b.label.text = name;
  return next;
}
export function appendBed(m: Mark) {
  const last = m.beds.at(-1)!;
  const id = nextId(m.beds, "B");
  const bottom = movedContact(last.bottom, (m.fontSize ?? 20) * 2.6);
  return {key: "beds:" + id, next: {...m, beds: [...m.beds, {id, bottom}]}};
}

export function strataSheet(m: Mark, base: import("../workspace/figure-path.js").Path): import("../workspace/sheet.js").Sheet {
  return {
    headers: [tr("표기"), tr("왼쪽 Y"), tr("오른쪽 Y"), tr("굴곡 높이"), tr("파장"), tr("채우기")],
    rows: m.beds.map((b) =>
      [b.label?.text, b.bottom.y, b.bottom.endY, b.bottom.amplitude, b.bottom.wavelength, b.fill].map((value) => ({
        value,
      })),
    ),
    append: () => [[base, appendBed(m).next]],
    removeRow: (i) => [[base, removeStrataPart(m, "beds:" + m.beds[i].id)]],
    write({row, col}, matrix) {
      const next = structuredClone(m);
      for (const [j, line] of matrix.entries())
        for (const [k, v] of line.entries()) {
          const b = next.beds[j + row],
            n = k + col;
          if (!b || n > 5) throw Error(tr('먼저 편집할 층을 추가해 주세요.'));
          if (!n) {
            if (v.trim()) b.label = {...b.label, text: v};
            else delete b.label;
          } else if (n === 5) {
            if (v.trim()) b.fill = v;
            else delete b.fill;
          } else {
            const prop = (["y", "endY", "amplitude", "wavelength"] as const)[n - 1];
            if (!v.trim() && prop !== "y") delete b.bottom[prop];
            else {
              const value = Number(v);
              if (!v.trim() || !Number.isFinite(value) || (n === 3 && value < 0) || (n === 4 && value <= 0))
                throw Error(tr('높이와 파장에 올바른 숫자를 입력해 주세요.'));
              b.bottom[prop] = value;
            }
          }
        }
      strataLayout(next);
      return [[base, next]];
    },
  };
}

type Stack = ReturnType<typeof strataLayout>;
function nearestContact(scene: Stack, p: Point, shifted: boolean, min = 0, max = scene.contacts.length - 1) {
  let index = min,
    dist = Infinity;
  scene.contacts.forEach((h, i) => {
    if (i < min || i > max) return;
    const level = shifted && scene.fault ? scene.fault.contactAt(i, p.x, p.y)?.y : h.at(p.x);
    if (level === undefined) return;
    const d = Math.abs(level - p.y);
    if (d < dist) {
      dist = d;
      index = i;
    }
  });
  return index;
}
function attachSide(m: Mark, scene: Stack, p: Point, head: boolean, limit: number) {
  const {contacts} = scene;
  const i = contacts.findIndex((h, k) => k > 0 && h.at(p.x) >= p.y);
  const b = clamp(i < 0 ? m.beds.length - 1 : i - 1, head ? 0 : limit, head ? limit : m.beds.length - 1);
  const y = contacts[b].at(p.x),
    h = contacts[b + 1].at(p.x) - y;
  const t = h < 0.001 ? Number(!head) : clamp(round((p.y - y) / h), 0, 1);
  if (head && t === 1 && b < limit) return {first: m.beds[b + 1].id};
  return head ? {first: m.beds[b].id, startAt: t} : {last: m.beds[b].id, endAt: t};
}

/** Attach the drawn line to the nearest roof and floor. A click spans
 * the stack. The same editor gesture can replace a fault without losing its style. */
function attachedRange(m: Mark, a: Point, b?: Point, vertical = false, afterFault = false) {
  const scene = strataLayout(m);
  let start = a,
    end = b ?? a;
  if (end.y < start.y) [start, end] = [end, start];
  const nearest = (p: Point) => nearestContact(scene, p, afterFault);
  const x = (v: number) => round(clamp(v, 0, m.width));
  const first = b ? Math.min(m.beds.length - 1, nearest(start)) : 0;
  const last = b ? Math.max(first, nearest(end) - 1) : m.beds.length - 1;
  const startX = x(start.x),
    endX = vertical ? startX : x(end.x);
  const outside = (x: number) => b && !vertical && !afterFault && (x === 0 || x === m.width);
  return {
    startX,
    endX,
    first: m.beds[first].id,
    last: m.beds[last].id,
    ...(outside(startX) ? attachSide(m, scene, {x: startX, y: start.y}, true, last) : {}),
    ...(outside(endX) ? attachSide(m, scene, {x: endX, y: end.y}, false, first) : {}),
  };
}
export function placeFault(m: Mark, a: Point, b?: Point, vertical = false) {
  const {startAt: _, endAt: __, ...style} = m.fault ?? {};
  const faultSpec: NonNullable<Mark["fault"]> = {...style, ...attachedRange(m, a, b, vertical)};
  const next = {...m, fault: faultSpec};
  try {
    const {fault} = strataLayout(next);
    if (!fault) return;
    return {key: "fault", next, fault};
  } catch {
    return;
  }
}

export function slideFault(m: Mark, dx: number, side?: "startX" | "endX", vertical = false, dy = 0) {
  const f = m.fault!;
  let left = f.startX,
    right = f.endX;
  if (side) {
    if (side === "startX") left = vertical ? right : clamp(left + dx, 0, m.width);
    else right = vertical ? left : clamp(right + dx, 0, m.width);
  } else {
    const step = clamp(dx, -Math.min(left, right), m.width - Math.max(left, right));
    left += step;
    right += step;
  }
  const next = {...m, fault: {...f, startX: round(left), endX: round(right)}};
  if (left !== 0 && left !== m.width) delete next.fault.startAt;
  if (right !== 0 && right !== m.width) delete next.fault.endAt;
  if (side && !vertical) {
    const scene = strataLayout(m),
      {start, end, first, last} = scene.fault!;
    const head = side === "startX",
      p = point(head ? left : right, (head ? start : end).y + dy);
    if (p.x === 0 || p.x === m.width) Object.assign(next.fault, attachSide(m, scene, p, head, head ? last : first));
    else if (Math.abs(dy) > 2) {
      if (head) next.fault.first = m.beds[nearestContact(scene, p, false, 0, last)].id;
      else next.fault.last = m.beds[nearestContact(scene, p, false, first + 1) - 1].id;
    }
  }
  try {
    strataLayout(next);
    return next;
  } catch {
    return m;
  }
}

export function placeIntrusion(m: Mark, a: Point, b?: Point, vertical = false) {
  const {first, last, startX, endX} = attachedRange(m, a, b, vertical, true);
  const list = m.intrusions ?? [],
    id = nextId(list, "I");
  const size = m.fontSize ?? 20,
    width = round(Math.min(size * 1.45, m.width * 0.28));
  const sections = [
    {at: 0, center: startX, width},
    {at: 0.5, center: round((startX + endX) / 2), width},
    {at: 1, center: endX, width},
  ];
  const next: Mark = {
    ...m,
    intrusions: [
      ...list,
      {
        id,
        first,
        last,
        sections,
        fill: "#e5e5e5",
        pattern: {kind: "chevron", spacing: round(size * 0.56), size: round((m.strokeWidth ?? 1.18) * 0.8)},
      },
    ],
  };
  try {
    const body = strataLayout(next).bodies.at(-1)!;
    return {key: "intrusions:" + id, next, body};
  } catch {
    return;
  }
}

export function shapeIntrusion(
  m: Mark,
  i: number,
  j: number,
  dx: number,
  dy: number,
  side: -1 | 0 | 1 = 0,
  shift = false,
) {
  const next = structuredClone(m);
  const spec = next.intrusions![i],
    parts = spec.sections,
    q = parts[j];
  const n = (x: number) => clamp(round(x), 0, m.width);
  if (j < 0) {
    const centers = parts.map((s) => s.center);
    const d = clamp(dx, -Math.min(...centers), m.width - Math.max(...centers));
    for (const p of parts) p.center = n(p.center + d);
  } else if (side) {
    const width = Math.max(0.25, round(q.width + (shift ? 2 : 1) * side * dx));
    if (!shift) q.center = n(q.center + (side * (width - q.width)) / 2);
    q.width = width;
  } else {
    q.center = n(q.center + dx);
    if (!shift && Math.abs(dy) > 2 && (!spec.faulted || !m.fault) && (j === 0 || j === parts.length - 1)) {
      const scene = strataLayout(m),
        {first, last, y, endY} = scene.bodies[i];
      const p = point(q.center, (j ? endY : y) + dy);
      if (j === 0) spec.first = m.beds[nearestContact(scene, p, true, 0, last)].id;
      else spec.last = m.beds[nearestContact(scene, p, true, first + 1) - 1].id;
    }
    if (!shift && j > 0 && j + 1 < parts.length) {
      const {height} = strataLayout(m).bodies[i];
      q.at = clamp(+(q.at + dy / height).toFixed(6), parts[j - 1].at + 0.000001, parts[j + 1].at - 0.000001);
    }
  }
  try {
    strataLayout(next);
    return next;
  } catch {
    return m;
  }
}
export function insertStation(m: Mark, i: number, j?: number) {
  const {spec, at} = strataLayout(m).bodies[i];
  const a = spec.sections;
  const gaps = a.slice(1).map((v, k) => v.at - a[k].at);
  const k = j ?? gaps.indexOf(Math.max(...gaps));
  if (!(gaps[k] > 0.00001) || a.length >= 1026) return;
  const p = at((a[k].at + a[k + 1].at) / 2);
  const next = structuredClone(m);
  next.intrusions![i].sections.splice(k + 1, 0, {
    at: p.at,
    center: round(p.center),
    width: Math.max(0.0001, round(p.width)),
  });
  return {key: "station:" + i + ":" + (k + 1), next};
}
