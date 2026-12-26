import { t } from "../../i18n/index.js";
import type {FieldLine, FieldLinesMark, FluxAnchor} from "./flux-types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {fluxLayout, otherPole, reflections} from "./flux-geometry.js";
import {nextId, scienceSheet} from "../../science-edit.js";
import type {Path} from "../../workspace/figure-path.js";

export function fluxPart(m: FieldLinesMark, key: string) {
  if (key === "first" || key === "second" || key === "scene") return {kind: key, i: 0} as const;
  if (!key.startsWith("lines:")) return;
  const i = m.lines.findIndex((l) => l.id === key.slice(6));
  if (i >= 0) return {kind: "lines", i} as const;
}
export function removeFluxPart(m: FieldLinesMark, key: string) {
  const part = fluxPart(m, key);
  if (part?.kind !== "lines") return m;
  return {...m, lines: m.lines.filter((_, i) => i !== part.i)};
}

function reflectAnchor(q: FluxAnchor, sx: number, sy: number): FluxAnchor {
  if ("x" in q) return {x: q.x * sx, y: q.y * sy};
  const v = q.at ?? 0;
  if ("pole" in q) {
    const pole = sx < 0 ? otherPole(q.pole) : q.pole;
    if (!q.side || q.side === "front") return {pole, at: v * sy};
    return {pole, at: v, side: sy > 0 ? q.side : q.side === "top" ? "bottom" : "top"};
  }
  if (q.edge === "left" || q.edge === "right")
    return {edge: sx > 0 ? q.edge : q.edge === "left" ? "right" : "left", at: v * sy};
  return {edge: sy > 0 ? q.edge : q.edge === "top" ? "bottom" : "top", at: v * sx};
}

/** Make each reflected copy independently editable, retaining its original connections. */
export function splitReflections(m: FieldLinesMark, i: number) {
  const next = structuredClone(m),
    line = m.lines[i];
  const {mirror: _, reverseAcross: flip, reverse, out, in: incoming, ...rest} = line;
  const copies: FieldLine[] = [];
  for (const {sx, sy} of reflections(line)) {
    const vector = ({x, y}: DiagramPoint) => ({x: x * sx, y: y * sy});
    copies.push({
      ...rest,
      id: copies.length ? nextId([...m.lines, ...copies], "L") : line.id,
      from: reflectAnchor(line.from, sx, sy),
      to: reflectAnchor(line.to, sx, sy),
      ...(out && {out: vector(out)}),
      ...(incoming && {in: vector(incoming)}),
      reverse: !!reverse !== (!!flip && sx < 0),
    });
  }
  next.lines.splice(i, 1, ...copies);
  return next;
}
export function addFieldLine(m: FieldLinesMark) {
  const id = nextId(m.lines, "L");
  // Prefer empty lanes. Point sources share the same end points.
  const layout = fluxLayout(m);
  const midpoints = layout.families.flat().map((c) => layout.invert(c.mid).y);
  let best = -1,
    height = 0;
  for (let i = -8; i <= 8; i++) {
    const y = (layout.b * i) / 10,
      d = Math.min(...midpoints.map((h) => Math.abs(h - y)), layout.b - Math.abs(y));
    if (d > best) {
      best = d;
      height = y;
    }
  }
  const at = m.shape === "point" ? 0 : Math.max(-1, Math.min(1, height / layout.r));
  const h = (4 / 3) * (height - at * layout.r);
  const line: FieldLine = {
    id,
    from: {pole: "first", at},
    to: {pole: "second", at},
    out: {x: m.gap / 3, y: h},
    in: {x: -m.gap / 3, y: h},
  };
  return {next: {...m, lines: [...m.lines, line]}, key: "lines:" + id};
}
export function fluxBounds(m: FieldLinesMark) {
  const {shape, gap, length, span, poleWidth: w} = m;
  return {
    minGap: shape === "point" ? w : 0.01,
    maxGap: length - (shape === "bar" ? 0.01 : w),
    minLength: gap + (shape === "bar" ? 0.01 : w),
    maxWidth: Math.min(span, shape === "bar" ? span : length - gap, shape === "point" ? gap : span),
  };
}
export function changePoleShape(m: FieldLinesMark, shape: FieldLinesMark["shape"]) {
  const gap = shape === "point" ? Math.max(m.poleWidth, m.gap) : m.gap;
  return {...m, shape, gap, length: Math.max(m.length, gap + (shape === "bar" ? 0.01 : m.poleWidth))};
}
export function fluxSheet(m: FieldLinesMark, base: Path) {
  return scienceSheet(
    m.lines,
    [...base, "lines"],
    [
      {key: "id", name: "선", locked: true},
      {key: "at", name: "화살촉 위치", numeric: true, optional: true},
      {key: "headSize", name: "화살촉 크기", numeric: true, optional: true},
      {key: "strokeWidth", name: "선 굵기", numeric: true, optional: true},
    ],
    (lines) => {
      for (const c of lines) {
        if ((c.at ?? 0) < 0 || (c.at ?? 0) > 1) throw Error(t('화살촉 위치는 0부터 1까지입니다.'));
        if ((c.headSize ?? 1) <= 0 || (c.strokeWidth ?? 1) <= 0) throw Error(t('화살촉 크기와 선 굵기는 양수입니다.'));
      }
    },
  );
}
