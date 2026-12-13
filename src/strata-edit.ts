import type {DiagramPoint as Point} from "./diagram-types.js";
import type {StrataMark as Mark, Horizon, RockFragment} from "./strata-types.js";
import {strataLayout, horizonLayout, bedThickness} from "./strata-geometry.js";
import {nextId} from "./science-edit.js";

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
    const next = {...m, beds, ...(m.fault?.last === bed.id && {fault: {...m.fault, last: id}})};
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
  if (kind === "fault") delete next.fault;
  else if (kind === "pattern") delete next.beds[i].pattern;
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
  if (next.fault) {
    const ref = next.beds[Math.max(0, i - 1)].id;
    if (!next.beds.some((b) => b.id === next.fault!.first)) next.fault.first = ref;
    if (!next.beds.some((b) => b.id === next.fault!.last)) next.fault.last = ref;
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

export function strataSheet(m: Mark, base: import("./figure-path.js").Path): import("./sheet.js").Sheet {
  return {
    headers: ["표기", "왼쪽 Y", "오른쪽 Y", "굴곡 높이", "파장", "채우기"],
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
          if (!b || n > 5) throw Error("먼저 편집할 층을 추가해 주세요.");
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
                throw Error("높이와 파장에 올바른 숫자를 입력해 주세요.");
              b.bottom[prop] = value;
            }
          }
        }
      strataLayout(next);
      return [[base, next]];
    },
  };
}

/** Attach the drawn line to the nearest roof and floor. A click spans
 * the stack. The same editor gesture can replace a fault without losing its style. */
export function placeFault(m: Mark, a: Point, b?: Point, vertical = false) {
  const {contacts} = strataLayout(m);
  let start = a,
    end = b ?? a;
  if (end.y < start.y) [start, end] = [end, start];
  const nearest = (p: Point) => {
    let index = 0,
      dist = Infinity;
    contacts.forEach((h, i) => {
      const d = Math.abs(h.at(p.x) - p.y);
      if (d < dist) {
        dist = d;
        index = i;
      }
    });
    return index;
  };
  const x = (v: number) => round(clamp(v, 0, m.width));
  const first = b ? Math.min(m.beds.length - 1, nearest(start)) : 0;
  const last = b ? Math.max(first, nearest(end) - 1) : m.beds.length - 1;
  const next = {
    ...m,
    fault: {
      ...m.fault,
      startX: x(start.x),
      endX: vertical ? x(start.x) : x(end.x),
      first: m.beds[first].id,
      last: m.beds[last].id,
    },
  };
  try {
    const {fault} = strataLayout(next);
    if (!fault) return;
    return {key: "fault", next, fault};
  } catch {
    return;
  }
}

export function slideFault(m: Mark, dx: number, side?: "startX" | "endX", vertical = false) {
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
  try {
    strataLayout(next);
    return next;
  } catch {
    return m;
  }
}
