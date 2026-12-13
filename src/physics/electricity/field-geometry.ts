import {checkGrid} from "../../graphics/diagram-grid.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import type {FieldAnchor, FieldDiagramMark, FieldPoint, FieldRegion, FieldVector, FieldWire} from "./field-types.js";
import {projectedArc, xy} from "../../graphics/projected.js";
import {cutLine, delta, dot, pointInside} from "../../graphics/geometry-clip.js";
import {degrees, orbitPoint, rad} from "../../earth/orbit-geometry.js";

import {rippleGeometry} from "../../drawing/ripple.js";
import {directionOf, offsetPoint} from "../../graphics/diagram-vector.js";
export {directionOf, offsetPoint} from "../../graphics/diagram-vector.js";

export function fieldPlane(m: FieldDiagramMark) {
  const {unit} = m;
  const ax = m.xAxis?.angle ?? 0,
    ay = m.yAxis?.angle ?? 90;
  const ux = Math.cos(ax * rad),
    uy = Math.sin(ax * rad),
    vx = Math.cos(ay * rad),
    vy = Math.sin(ay * rad);
  const determinant = ux * vy - uy * vx;
  if (Math.abs(determinant) < 1e-5) throw new RangeError("Field axes must not be parallel");
  const map = ({x, y}: DiagramPoint) => ({x: unit * (ux * x + vx * y), y: -unit * (uy * x + vy * y)});
  const invert = ({x, y}: DiagramPoint) => ({
    x: (vy * x + vx * y) / (unit * determinant),
    y: -(uy * x + ux * y) / (unit * determinant),
  });
  const project = (x: number, y: number) => map({x, y});
  return {map, invert, project, ax, ay};
}
export function fieldMotion(m: FieldDiagramMark, p: FieldPoint) {
  return p.motion ?? (m.xAxis && !m.yAxis ? "x" : !m.xAxis && m.yAxis ? "y" : "free");
}

export function pointRadius(m: FieldDiagramMark, p: FieldPoint) {
  return p.radius ?? (p.kind === "dot" ? (m.fontSize ?? 26) * 0.16 : (m.radius ?? (m.fontSize ?? 26) * 0.32));
}
export function regionLayout(plane: ReturnType<typeof fieldPlane>, r: FieldRegion) {
  const {x, y, width: w, height: h} = r;
  const {project} = plane;
  const corners = [project(x, y + h), project(x + w, y + h), project(x + w, y), project(x, y)];
  const center = project(x + w / 2, y + h / 2),
    angle = r.angle ?? 90;
  const at = (u: number, v: number) => project(x + ((u + 1) * w) / 2, y + ((v + 1) * h) / 2);
  const polar = (angle: number) => at(Math.cos(angle * rad), Math.sin(angle * rad));
  const start = r.sector?.start ?? 0,
    sweep = r.sector?.sweep ?? 360;
  const sector = r.sector
    ? (() => {
        if (!(sweep > 0 && sweep <= 360)) throw new RangeError("Invalid magnetic field sector angle");
        const count = Math.ceil(sweep / 3);
        const boundary = Array.from({length: count + 1}, (_, i) => polar(start + (sweep * i) / count));
        if (sweep < 360) boundary.push(center);
        const d = projectedArc(at, start, sweep) + (sweep < 360 ? "L" + xy(center) : "") + "Z";
        const unproject = (q: DiagramPoint) => {
          const p = plane.invert(delta(q, center));
          const u = (2 * p.x) / w,
            v = (2 * p.y) / h;
          return {angle: degrees(Math.atan2(v, u) / rad), radius: Math.hypot(u, v)};
        };
        return {d, boundary, start, sweep, polar, unproject};
      })()
    : undefined;
  const mask = sector?.boundary ?? corners;
  const normal = offsetPoint({x: 0, y: 0}, angle + 90, 1);
  const extent = sector
    ? 2 * Math.max(...mask.map((q) => Math.abs(dot(delta(q, center), normal))))
    : Math.max(
        Math.abs(dot(delta(corners[0], corners[1]), normal)),
        Math.abs(dot(delta(corners[0], corners[3]), normal)),
      );
  const count = r.columns ?? 4,
    inset = Math.min(0.49, r.insetX ?? 0.125);
  // Offset parallel lines along their common normal, then intersect with the projected quadrilateral.
  const arrows =
    r.direction === "parallel"
      ? Array.from({length: count}, (_, i) => {
          const fraction = count === 1 ? 0 : (i / (count - 1) - 0.5) * (1 - 2 * inset);
          return cutLine(offsetPoint(center, angle + 90, extent * fraction), angle, [mask]);
        }).flat()
      : [];
  const rows = r.rows ?? 3,
    columns = r.columns ?? 3;
  const ix = r.insetX ?? 0.16,
    iy = r.insetY ?? 0.16,
    top = r.topInset ?? iy;
  const moments =
    r.direction === "moments"
      ? Array.from({length: rows * columns}, (_, i) => {
          const col = i % columns,
            row = Math.floor(i / columns);
          const u = columns === 1 ? 0.5 : ix + (col * (1 - 2 * ix)) / (columns - 1);
          const v = rows === 1 ? (1 + iy - top) / 2 : 1 - top - (row * (1 - iy - top)) / (rows - 1);
          const value = r.moments?.[i];
          return {
            row,
            col,
            index: i,
            center: project(x + w * u, y + h * v),
            angle: value === undefined ? angle : value,
          };
        })
      : [];
  const hidden = new Set(r.hiddenSymbols);
  const symbols: {center: DiagramPoint; row: number; col: number; index: number; visible: boolean}[] = [];
  if (r.direction === "into" || r.direction === "out") {
    const {columns: wCols = 2, rows: hRows = 2, insetX = 0.25, insetY = 0.25, topInset = insetY} = r;
    for (let row = 0; row < hRows; row++)
      for (let col = 0; col < wCols; col++) {
        const u = wCols === 1 ? 0.5 : insetX + ((1 - 2 * insetX) * col) / (wCols - 1);
        const v =
          hRows === 1 ? (1 + insetY - topInset) / 2 : 1 - topInset - (row * (1 - topInset - insetY)) / (hRows - 1);
        const index = row * wCols + col;
        symbols.push({row, col, index, visible: !hidden.has(index), center: project(x + u * w, y + v * h)});
      }
  }
  const inside = (p: {center: DiagramPoint}) => !sector || pointInside(p.center, mask);
  return {
    corners,
    center,
    sector,
    arrows,
    moments: moments.filter(inside),
    symbols: symbols.filter(inside),
    angle,
    extent,
  };
}

export function fieldLayout(m: FieldDiagramMark) {
  const plane = fieldPlane(m);
  const {map} = plane;
  for (const axis of [m.xAxis, m.yAxis])
    if (axis && axis.min >= axis.max) throw new RangeError("Field axis maximum must be greater than minimum");
  checkGrid(m.grid);
  const points = new Map(m.points.map((p) => [p.id, p]));
  if (points.size !== m.points.length) throw new TypeError("Duplicate field point ID");
  const wires = m.wires ?? [];
  if (new Set(wires.map((w) => w.id)).size !== wires.length) throw new TypeError("Duplicate wire ID");
  const resolve = (a: FieldAnchor) => {
    if (typeof a !== "string") return map(a);
    const p = points.get(a);
    if (!p) throw new TypeError("Unknown field point: " + a);
    return map(p);
  };
  function vector(v: FieldVector) {
    const origin = resolve(v.from);
    const gap =
      v.gap ??
      (typeof v.from === "string" && points.get(v.from)!.kind !== "dot" ? pointRadius(m, points.get(v.from)!) : 0);
    const end = offsetPoint(origin, v.angle, m.unit * v.length);
    const start = offsetPoint(origin, v.angle, Math.min(gap, m.unit * v.length * 0.8));
    const ripple = v.ripple && rippleGeometry(start, end, v.angle, v.headSize ?? (m.fontSize ?? 26) * 0.47, v.ripple);
    const trail = v.trail && {
      back: offsetPoint(origin, v.angle, -v.trail.back * m.unit),
      forward: offsetPoint(origin, v.angle, v.trail.forward * m.unit),
    };
    return {origin, start, end, ripple, trail};
  }
  function wire(w: FieldWire) {
    if (w.kind === "straight") {
      const from = map(w.from),
        to = map(w.to),
        length = Math.hypot(to.x - from.x, to.y - from.y);
      if (length < 0.0001) throw new RangeError("A straight wire needs distinct endpoints");
      if (w.current?.at !== undefined && (w.current.at < 0 || w.current.at > 1))
        throw new RangeError("Current position must lie on the wire");
      return {
        kind: w.kind,
        from,
        to,
        length,
        center: {x: (from.x + to.x) / 2, y: (from.y + to.y) / 2},
        angle: directionOf(from, to),
      };
    }
    const center = map(w.center);
    const orbit = {
      id: w.id,
      cx: center.x,
      cy: center.y,
      rx: w.radius * m.unit,
      ry: (w.radiusY ?? w.radius) * m.unit,
      rotation: w.rotation ?? 0,
    };
    return {kind: w.kind, center, orbit};
  }
  const paths = wires.map(wire);
  function current(i: number) {
    const path = paths[i],
      current = wires[i].current;
    const offset = current?.offset ?? 12;
    const length = current?.length ?? (m.fontSize ?? 26) * 1.8;
    let pivot: DiagramPoint, angle: number;
    if (path.kind === "straight") {
      const point = offsetPoint(path.from, path.angle, path.length * (current?.at ?? 0.5));
      pivot = offsetPoint(point, path.angle + 90, offset);
      angle = path.angle;
    } else {
      const a = current?.at ?? 60;
      const d = Math.max(offset, 1 - Math.min(path.orbit.rx, path.orbit.ry));
      pivot = orbitPoint(path.orbit, a, d);
      angle = directionOf(pivot, orbitPoint(path.orbit, a + 0.01, d));
    }
    if (current?.reverse) angle += 180;
    return {pivot, from: offsetPoint(pivot, angle, -length / 2), to: offsetPoint(pivot, angle, length / 2), angle};
  }
  return {
    plane,
    resolve,
    points: m.points.map(map),
    vectors: m.vectors?.map(vector) ?? [],
    paths,
    current,
    regions: m.regions?.map((r) => regionLayout(plane, r)) ?? [],
  };
}
