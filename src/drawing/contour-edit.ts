import {t as tr} from "../i18n/index.js";
import {inkAngle} from "./pattern-motifs.js";
import type {ContourDrawingMark, DrawingContour} from "./contour-types.js";
import type {CurveKnot} from "../graphics/cubic.js";
import {splitSegment} from "../graphics/cubic.js";
import type {DiagramPoint as Point} from "../graphics/diagram-types.js";
import {nextId, scienceSheet} from "../science-edit.js";
import {contourShape} from "./contour-geometry.js";
import type {Path} from "../workspace/figure-path.js";
import type {Sheet} from "../workspace/sheet.js";
import {delta} from "../graphics/geometry-clip.js";

export function contourPart(m: ContourDrawingMark, key: string) {
  if (key === "drawing") return {kind: "drawing", i: 0, j: 0} as const;
  if (key.startsWith("pattern:")) {
    const i = m.shapes.findIndex((s) => s.id === key.slice(8) && s.pattern);
    if (i >= 0) return {kind: "pattern", i, j: 0} as const;
  }
  if (key.startsWith("gradient:")) {
    const i = m.shapes.findIndex((s) => s.id === key.slice(9) && s.fill && s.endFill);
    if (i >= 0) return {kind: "gradient", i, j: 0} as const;
  }
  if (key.startsWith("shapes:")) {
    const i = m.shapes.findIndex((s) => s.id === key.slice(7));
    if (i >= 0) return {kind: "shapes", i, j: 0} as const;
  }
  const a = /^knots:(\d+):(\d+)$/.exec(key);
  if (a && m.shapes[+a[1]]?.knots[+a[2]]) return {kind: "knots", i: +a[1], j: +a[2]} as const;
}

export function removeContourPart(m: ContourDrawingMark, key: string) {
  const part = contourPart(m, key);
  if (!part) return m;
  const {i, j, kind} = part,
    next = structuredClone(m),
    s = next.shapes[i];
  if (kind === "pattern") delete s.pattern;
  else if (kind === "gradient") {
    delete s.endFill;
    delete s.colorStops;
    delete s.radialStart;
    delete s.followContour;
  } else if (kind === "shapes" && m.shapes.length > 1) next.shapes.splice(i, 1);
  else if (kind === "knots" && s.knots.length > 2) {
    s.knots.splice(j, 1);
    if (!s.closed) {
      delete s.knots[0].in;
      delete s.knots.at(-1)!.out;
    }
  } else return m;
  return next;
}

export function transformContour(
  s: DrawingContour,
  pivot: Point,
  sx = 1,
  sy = 1,
  rotation = 0,
  dx = 0,
  dy = 0,
): DrawingContour {
  const a = (rotation * Math.PI) / 180,
    c = Math.cos(a),
    t = Math.sin(a);
  const vector = (q: Point) => ({x: q.x * sx * c + q.y * sy * t, y: q.y * sy * c - q.x * sx * t});
  const knots = s.knots.map((k) => {
    const v = vector(delta(k, pivot));
    return {
      ...k,
      x: v.x + pivot.x + dx,
      y: v.y + pivot.y + dy,
      ...(k.in && {in: vector(k.in)}),
      ...(k.out && {out: vector(k.out)}),
    };
  });
  return {
    ...s,
    knots,
    ...(rotation && s.pattern ? {pattern: {...s.pattern, angle: inkAngle(s.pattern) + rotation}} : {}),
    ...(rotation && s.endFill && s.radialStart === undefined ? {angle: (s.angle ?? -90) + rotation} : {}),
  };
}
export function moveContour(m: ContourDrawingMark, i: number, dx: number, dy: number, independent = false) {
  const group = m.shapes[i].group;
  return {
    ...m,
    shapes: m.shapes.map((shape, k) =>
      k === i || (!independent && group && shape.group === group)
        ? transformContour(shape, {x: 0, y: 0}, 1, 1, 0, dx, dy)
        : shape,
    ),
  };
}

export function insertContourPoint(s: DrawingContour, j: number, t = 0.5) {
  const end = j === s.knots.length - 1;
  const list = s.closed && end ? [...s.knots, {...s.knots[0]}] : s.knots;
  const knots = splitSegment(list, j, t);
  if (s.closed && end) {
    const last = knots.pop()!;
    if (last.in) knots[0].in = last.in;
  }
  return {...s, knots};
}
export function editContourKnot(s: DrawingContour, j: number, mode: "smooth" | "corner" | "free") {
  const knots = structuredClone(s.knots),
    k = knots[j];
  if (mode === "corner") {
    delete k.out;
    delete k.in;
    delete k.smooth;
  } else if (mode === "free") k.smooth = false;
  else {
    const prev = knots[j - 1] ?? (s.closed ? knots.at(-1) : undefined),
      next = knots[j + 1] ?? (s.closed ? knots[0] : undefined);
    let v = delta(next ?? k, prev ?? k);
    if (Math.hypot(v.x, v.y) < 1e-6) v = delta(next ?? k, k);
    const len = Math.max(0.0001, Math.hypot(v.x, v.y));
    const handle = (p: Point, side: number) => {
      const r = ((Math.hypot(p.x - k.x, p.y - k.y) / len) * side) / 3;
      return {x: v.x * r, y: v.y * r};
    };
    if (prev) k.in = handle(prev, -1);
    if (next) k.out = handle(next, 1);
    k.smooth = true;
  }
  return {...s, knots};
}

export function addContour(m: ContourDrawingMark, kind: "line" | "box" | "ellipse" | "copy", i = 0) {
  const {center} = contourShape(m.shapes[i]),
    r = m.fontSize ?? 23,
    id = nextId(m.shapes, "s");
  const q = (x: number, y: number): CurveKnot => ({x: center.x + x * r, y: center.y + y * r});
  let shape: DrawingContour;
  if (kind === "copy") {
    const copy = transformContour(m.shapes[i], center, 1, 1, 0, r, r);
    delete copy.group;
    shape = {...copy, id, title: tr("{0} 복사본", copy.title ?? copy.id)};
  } else if (kind === "line") {
    shape = {
      id,
      title: tr("곡선"),
      knots: [
        {...q(-3, 1), out: {x: r, y: -2 * r}},
        {...q(3, 0), in: {x: -2 * r, y: r}},
      ],
    };
  } else if (kind === "ellipse") {
    const t = 0.5522847498307936 * r;
    shape = {
      id,
      title: tr("타원"),
      closed: true,
      fill: "#ddd",
      knots: [
        {...q(-2, 0), in: {x: 0, y: t}, out: {x: 0, y: -t}, smooth: true},
        {...q(0, -1), in: {x: -2 * t, y: 0}, out: {x: 2 * t, y: 0}, smooth: true},
        {...q(2, 0), in: {x: 0, y: -t}, out: {x: 0, y: t}, smooth: true},
        {...q(0, 1), in: {x: 2 * t, y: 0}, out: {x: -2 * t, y: 0}, smooth: true},
      ],
    };
  } else shape = {id, title: tr("면"), closed: true, fill: "#eee", knots: [q(-2, -1), q(2, -1), q(2, 1), q(-2, 1)]};
  return {next: {...m, shapes: [...m.shapes, shape]}, key: "shapes:" + id};
}

export function contourSheet(s: DrawingContour, path: Path): Sheet {
  const rows = s.knots.map((k) => ({x: k.x, y: k.y, ix: k.in?.x, iy: k.in?.y, ox: k.out?.x, oy: k.out?.y}));
  const sheet = scienceSheet(rows, path, [
    {key: "x", name: "X", numeric: true},
    {key: "y", name: "Y", numeric: true},
    {key: "ix", name: tr("진입 X"), numeric: true, optional: true},
    {key: "iy", name: tr("진입 Y"), numeric: true, optional: true},
    {key: "ox", name: tr("출발 X"), numeric: true, optional: true},
    {key: "oy", name: tr("출발 Y"), numeric: true, optional: true},
  ]);
  return {
    ...sheet,
    write(start, matrix) {
      const values = sheet.write(start, matrix)[0][1] as typeof rows;
      const knots = values.map(({x, y, ix, iy, ox, oy}, j) => {
        const k: CurveKnot = {x, y};
        if (ix !== undefined || iy !== undefined) k.in = {x: ix ?? 0, y: iy ?? 0};
        if (ox !== undefined || oy !== undefined) k.out = {x: ox ?? 0, y: oy ?? 0};
        const previous = rows[j];
        if (
          previous.ix === ix &&
          previous.iy === iy &&
          previous.ox === ox &&
          previous.oy === oy &&
          s.knots[j].smooth !== undefined
        )
          k.smooth = s.knots[j].smooth;
        return k;
      });
      return [[path, knots]];
    },
  };
}
