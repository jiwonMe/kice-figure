import {
  appendDeclarations,
  formatFields,
  formatRow,
  freeId,
  isFree,
  pointKinds,
  pointLabel,
  quote,
  readSource,
  setAnnotation,
  setDirective,
  setFields,
  splitArguments,
  tidy,
  unquote,
  type Declaration,
  type Source,
  type Fields,
} from "./source.js";
import {isRelation, titles, type RelationKind} from "./relations/spec.js";
import {parentsOf} from "./dependencies.js";
import {pruneCoordinateLinks} from "./coordinate-links.js";
import {isDeletedDragSetting} from "./motion/drag-settings.js";
import type {Frame, Vec} from "./types.js";

export {parentsOf, linkedPoints} from "./dependencies.js";

export type Edit = {dsl: string; ids: string[]; rename?: string};
export const objectNames: Record<string, string> = {
  FreePoint: "자유점",
  MidPoint: "중점",
  Division: "내분·외분점",
  Intersect: "교점",
  Projection: "수선의 발",
  ReflectPoint: "대칭점",
  PointOnPath: "경로 위의 점",
  ArcEnd: "호의 끝점",
  ClosestPointOnPath: "경로 위의 최근접점",
  VectorOffset: "벡터 방향의 점",
  DirectionalOffset: "지정 방향의 점",
  PathTangentOffset: "접선 방향의 점",
  TangentLine: "접선 위의 점",
  AsymptotePoint: "점근선 위의 점",
  Centroid: "무게중심",
  Orthocenter: "수심",
  RotatePoint: "회전한 점",
  DilatePoint: "확대·축소한 점",
  TranslatePoint: "평행이동한 점",
  Point3D: "공간의 점",
  Tangent: "원의 접점",
  ConicTangent: "이차곡선의 접점",
  FuncTangent: "함수의 접점",
  Line: "직선",
  Segment: "선분",
  Ray: "반직선",
  Vector: "벡터",
  Circle: "원",
  Arc: "호",
  Polygon: "다각형",
  Circumcircle: "외접원",
  Incircle: "내접원",
  AngleBisector: "각의 이등분선",
  PerpendicularLine: "수직선",
  ParallelLine: "평행선",
  Ellipse: "타원",
  Hyperbola: "쌍곡선",
  QuadraticFD: "포물선",
  Function: "함수",
  ParametricCurve: "매개변수 곡선",
  AngleAnnotation: "각 표시",
  Text: "글자·수식",
  FillRegion: "음영",
  Annotation: "표시",
  Scene3D: "시점",
  Plane: "평면",
  Sphere: "구",
  Cylinder: "원기둥",
  Box: "직육면체",
  Line3D: "공간 직선",
  SpherePlane: "구의 단면",
};
export function kindTitle(q: Declaration) {
  if (isRelation(q)) return titles[q.kind as RelationKind];
  if (q.kind === "FreePoint" && !isFree(q)) return "수식으로 정한 점";
  if (q.kind === "AngleAnnotation" && unquote(q.fields.markKind) === "right") return "직각 표시";
  return Object.hasOwn(objectNames, q.kind) ? objectNames[q.kind] : q.kind;
}
export function rowLabel(s: Source, q: Declaration) {
  return unquote(
    q.kind === "Text" ? q.fields.text : q.kind === "AngleAnnotation" ? q.fields.label : s.notes.get(q.id)?.fields.label,
  );
}
export const displayLabel = (v: string) => v.replace(/^\$\\mathrm\{([A-Za-z0-9]+)\}\$$/u, "$1");
export function automaticLength(s: Source, q: Declaration) {
  const a = s.notes.get(q.id)?.fields;
  return (
    (q.kind === "Segment" || q.kind === "Vector") &&
    !rowLabel(s, q) &&
    a?.labelAnchor != null &&
    a.labelSide != null &&
    a.labelOffset != null
  );
}
export function updateLabel(dsl: string, id: string, raw: string, length = false) {
  const s = readSource(dsl),
    q = s.byId.get(id);
  if (!q) throw Error(id + " 객체를 찾을 수 없습니다.");
  const text = raw.trim();
  const math = text.startsWith("$") && text.endsWith("$") && text.length > 2;
  const value = quote(text);
  if (q.kind === "Text") {
    if (!text) return removeRows(dsl, [id]).dsl;
    return setFields(dsl, id, {text: value, isLatex: math, visible: true});
  }
  if (q.kind === "AngleAnnotation")
    return setFields(dsl, id, {label: text ? value : undefined, isLatex: math || undefined});
  const point = pointKinds.has(q.kind);
  const upright = point && /^[A-Z](?:[A-Z]|\d)*$/.test(text);
  const note = s.notes.get(id)?.fields;
  return setAnnotation(dsl, id, {
    visible: true,
    label: text ? (upright ? quote(pointLabel(text)) : value) : undefined,
    ...(point && {labelPosition: note?.labelPosition ?? '"top"', pointSize: note?.pointSize ?? 0}),
    // ClassGeo requires all three placement fields for a segment label. Keeping
    // them after deleting the text requests a computed length, even on vectors.
    ...((q.kind === "Segment" || q.kind === "Vector") && {
      labelAnchor: text || length ? (note?.labelAnchor ?? '"middle"') : undefined,
      labelSide: text || length ? (note?.labelSide ?? '"left"') : undefined,
      labelOffset: text || length ? (note?.labelOffset ?? 10) : undefined,
    }),
  });
}

export function removeRows(dsl: string, ids: string[]) {
  const s = readSource(dsl);
  const gone = new Set(ids.filter((q) => s.byId.has(q)));
  const children = new Map<string, string[]>();
  for (const q of s.rows)
    for (const parent of parentsOf(s, q)) {
      const list = children.get(parent) ?? [];
      list.push(q.id);
      children.set(parent, list);
    }
  for (const id of gone) for (const child of children.get(id) ?? []) gone.add(child);
  const indexes = new Set([...gone].map((id) => s.byId.get(id)!.index));
  const affected = s.rows
    .filter((q) => gone.has(q.id) && !ids.includes(q.id) && q.kind !== "Annotation")
    .map((q) => q.id);
  return {
    dsl: pruneCoordinateLinks(
      s.lines
        .filter((line, i) => !indexes.has(i) && !isDeletedDragSetting(line, gone))
        .join("\n")
        .trimEnd(),
    ),
    affected,
    ids: [],
  };
}

// Keep a symbolic label or fill attached to its geometric anchor. Subsequent
// moves accumulate one additive offset, without growing the expression.
function translatedCoordinate(raw: string, d: number) {
  if (!d) return raw;
  if (Number.isFinite(+raw)) return String(tidy(+raw + d));
  const expr = raw.match(/^\$\{([^{}]+)\}$/)?.[1];
  if (!expr) return raw;
  const suffix = expr.match(/\+\((-?[\d.]+)\)$/);
  const rest = suffix ? expr.slice(0, suffix.index) : expr;
  const offset = tidy(d + Number(suffix?.[1] ?? 0));
  if (!Number.isFinite(offset)) return raw;
  return "$" + "{" + rest + (offset ? "+(" + offset + ")" : "") + "}";
}

// Translate only independent coordinates. The solver updates connected points.
export function translate(dsl: string, ids: string[], delta: Vec) {
  const s = readSource(dsl);
  for (const id of new Set(ids)) {
    const q = s.byId.get(id);
    if (!q) continue;
    const offset = (a: string, b: string) => [tidy(+a + delta.x), tidy(+b + delta.y)];
    if (isFree(q)) s.lines[q.index] = formatRow(q, {}, offset(q.positional[0], q.positional[1]).map(String));
    else if (q.kind === "Text" && q.fields.x && q.fields.y)
      s.lines[q.index] = formatRow(q, {
        x: translatedCoordinate(q.fields.x, delta.x),
        y: translatedCoordinate(q.fields.y, delta.y),
      });
    else if (q.kind === "FillRegion" && q.fields.seedX && q.fields.seedY)
      s.lines[q.index] = formatRow(q, {
        seedX: translatedCoordinate(q.fields.seedX, delta.x),
        seedY: translatedCoordinate(q.fields.seedY, delta.y),
      });
  }
  return s.lines.join("\n");
}
export function moveable(q: Declaration) {
  return isFree(q) || q.kind === "Text" || q.kind === "FillRegion";
}

export function setFrame(dsl: string, frame: Frame) {
  const {x, y, width, height} = frame;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0)
    throw Error("프레임 크기를 확인하세요.");
  return setDirective(dsl, "frame", formatFields({x: tidy(x), y: tidy(y), width: tidy(width), height: tidy(height)}));
}
/** Reveal more of the same construction, keeping its centre, aspect ratio
 * and printed size. Do not change axis limits or the points themselves. */
export function expandFrame(dsl: string, frame: Frame, factor = 1.2) {
  const {x, y, width, height} = frame;
  return setFrame(dsl, {
    x: x - (width * (factor - 1)) / 2,
    y: y - (height * (factor - 1)) / 2,
    width: width * factor,
    height: height * factor,
  });
}
// A moved caption becomes a Text row. If its conventional ID was taken,
// remember the allocated ID without giving it a new meaning in ClassGeo.
export function axisText(s: Source, key: string) {
  const prefix = "# kice axis " + key + ": ";
  const id =
    s.lines
      .find((line) => line.startsWith(prefix))
      ?.slice(prefix.length)
      .trim() ?? "axis_" + key;
  const row = s.byId.get(id);
  return row?.kind === "Text" ? row : undefined;
}

export function setAxes(dsl: string, enabled: boolean, update: Fields = {}) {
  const s = readSource(dsl),
    f = s.frame ?? {x: -5, y: -3.5, width: 10, height: 7};
  // Keep the previous bounds and captions when toggling the axes off.
  // A comment also works on an otherwise empty sheet, which ClassGeo can't
  // export when the sole object is an invisible axis.
  const saved = s.lines.findIndex((line) => line.startsWith("# kice axes: "));
  const axes = s.meta.get("axes");
  if (!enabled && !axes) return dsl;
  const current = splitArguments(axes?.value ?? (saved >= 0 ? s.lines[saved].slice(13) : "")).fields;
  const fields: Fields = {
    xMin: tidy(f.x + f.width * 0.07),
    xMax: tidy(f.x + f.width * 0.9),
    yMin: tidy(f.y + f.height * 0.08),
    yMax: tidy(f.y + f.height * 0.88),
    ...current,
    ...update,
  };
  if (!enabled && axes) s.lines[axes.index] = "# kice axes: " + axes.value;
  else if (saved >= 0 && !axes) s.lines[saved] = "@axes: " + formatFields(fields);
  const visible = enabled && String(fields.showLabels) !== "false";
  for (const name of ["xLabel", "yLabel", "originLabel"]) {
    const q = axisText(s, name);
    if (q && fields[name] === '""' && (!enabled || saved >= 0 || Object.hasOwn(update, "showLabels"))) {
      s.lines[q.index] = formatRow(q, {visible});
    }
  }
  return enabled ? setDirective(s.lines.join("\n"), "axes", formatFields(fields)) : s.lines.join("\n");
}
export function normalizeFormula(expr: string) {
  return expr
    .trim()
    .replace(/^(?:[yf]|[a-zA-Z_]\w*\(x\))\s*=\s*/, "")
    .replaceAll("−", "-")
    .replaceAll("²", "^2")
    .replaceAll("³", "^3")
    .replaceAll("π", "pi")
    .replaceAll("×", "*")
    .replaceAll("÷", "/");
}
export function makeFunction(
  dsl: string,
  expr: string,
  range: [number, number],
  id?: string,
  extra: Fields = {},
  preferredId = "f",
): Edit {
  const s = readSource(dsl);
  const fn = id ?? freeId(s, preferredId);
  const [xMin, xMax] = range;
  const formula = normalizeFormula(expr);
  if (!formula || !Number.isFinite(xMin + xMax) || xMax <= xMin) throw Error("함수식과 정의역의 시작·끝을 확인하세요.");
  const args = [quote(formula)],
    fields = {xMin: tidy(xMin), xMax: tidy(xMax), ...extra};
  if (id) {
    if (s.byId.get(id)?.kind !== "Function") throw Error("함수를 선택하세요.");
    return {dsl: setFields(dsl, id, fields, args), ids: [id]};
  }
  const obj = fn + ": Function(" + formatFields(fields, args) + ")";
  return {dsl: appendDeclarations(dsl, [obj]), ids: [fn]};
}
