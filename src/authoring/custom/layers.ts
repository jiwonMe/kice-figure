import { t as tr } from "../../i18n/index.js";
import type {FigureMark} from "../../types.js";
import type {DiagramPoint} from "../../graphics/diagram-types.js";
import {expandMark, type PresetFactory} from "../../assistant/patch.js";
import {presets} from "../../assistant/native.js";
import {assertFigureSchema} from "../../validate.js";
import {ensure, keys, numberField, object, shortText} from "../fields.js";
import {inspectJson} from "./spec.js";

type Props = Record<string, unknown>;
type Size = {width: number; height: number};
const coordinate = (n: unknown) => numberField("위치", 0, -6000, 6000).read(n);
const extent = (n: unknown) => numberField("크기", 1, 0.01, 4000).read(n);
const strokeProps = ["stroke", "strokeWidth", "dash"];
const lineProps = [...strokeProps, "x2", "y2", "from", "to", "label", "fontSize", "dx", "dy"];
const common = ["x", "y", "name"];
const properties: Record<string, string[]> = {
  Radial: [
    "stroke",
    "values",
    "labels",
    "fills",
    "radius",
    "start",
    "hole",
    "sweep",
    "depth",
    "fontSize",
    "strokeWidth",
  ],
  Circle: ["r", "radius", "fill", ...strokeProps],
  Rect: ["width", "height", "fill", "cornerRadius", ...strokeProps],
  Text: ["text", "fontSize", "angle", "align", "fill", "baseline", "font"],
  Polygon: ["points", "pattern", "fill", ...strokeProps],
  Path: ["points", "closed", "fill", ...strokeProps],
  Line: [...lineProps, "bend"],
  Arrow: [...lineProps, "double", "bend", "headSize"],
  Spring: [...lineProps, "coils", "radius", "lead"],
  Dimension: [...lineProps, "baseline", "axis", "gap", "extension"],
  Angle: ["vertex", "from", "to", "radius", "square", "rays", "label", "dx", "dy", "fontSize", "strokeWidth"],
};
function point(q: unknown): DiagramPoint {
  if (Array.isArray(q) && q.length === 2) return {x: coordinate(q[0]), y: coordinate(q[1])};
  keys(q, ["x", "y"], "좌표");
  return {x: coordinate(q.x), y: coordinate(q.y)};
}
function checkStyle(v: Props) {
  if (Array.isArray(v.dash))
    ensure(
      v.dash.length <= 8 && v.dash.every((z) => typeof z === "number" && z >= 0.1 && z <= 200),
      tr('점선의 간격을 확인하세요.'),
    );
  for (const k of ["stroke", "fill"])
    if (v[k] !== undefined)
      ensure(
        typeof v[k] === "string" &&
          /^(?:#[a-f0-9]{3}|#[a-f0-9]{6}|black|white|gray|grey|transparent|none)$/i.test(v[k] as string),
        tr('색은 3자리나 6자리 HEX 값으로 지정하세요.'),
      );
  if (v.strokeWidth !== undefined) numberField("선 굵기", 1, 0, 40).read(v.strokeWidth);
  if (v.fontSize !== undefined) numberField("글자 크기", 18, 4, 150).read(v.fontSize);
}
export function renderLayer(type: string, props: Props, id: string): FigureMark {
  keys(props, [...common, ...properties[type]], id);
  checkStyle(props);
  const {name = id, x = 0, y = 0, ...style} = props;
  const origin = point([x, y]);
  const title = shortText("요소 이름", "", 64, 1).read(name);
  const base = {name: title, x: 0, y: 0};
  if (type === "Radial") {
    const {values, labels = [], fills = [], depth = 0.7, radius, stroke, ...rest} = style;
    ensure(
      stroke === undefined || /^(?:black|#(?:000|111|000000|111111))$/i.test(String(stroke)),
      tr('원판의 테두리는 검정으로 지정하세요.'),
    );
    ensure(
      Array.isArray(values) &&
        values.length > 0 &&
        values.length <= 64 &&
        values.every((v) => typeof v === "number" && v > 0),
      tr('원형 구간의 각 값은 양수입니다. 최대 64칸까지 가능합니다.'),
    );
    ensure(
      Array.isArray(labels) && (!labels.length || labels.length === values.length) && Array.isArray(fills),
      tr('원판의 이름은 비우거나 칸 수와 맞춰 주세요.'),
    );
    const at = numberField("이름 위치", 0.7, 0, 1).read(depth);
    const slices = values.map((value, i) => {
      const fill = fills[i % fills.length] ?? "white";
      checkStyle({fill});
      const text = shortText("칸 이름", "", 24).read(labels[i] ?? "");
      return {value, fill, ...(text && {label: {text, depth: at}})};
    });
    return {
      type: "radialDiagram",
      name: title,
      ...origin,
      radius: extent(radius),
      ...rest,
      bands: [{slices}],
    } as FigureMark;
  }
  if (type === "Text" || type === "Circle" || type === "Rect") {
    const {dash, ...rest} = style;
    const p: Props = {...rest, name: title, ...origin, ...(dash !== undefined && {strokeDash: dash})};
    if (type === "Text") {
      p.text = shortText("표시할 글자", "", 250).read(style.text);
      p.font ??= "kice:gothic";
    } else if (type === "Rect") {
      p.width = extent(p.width);
      p.height = extent(p.height);
    } else p.radius = extent(p.radius ?? p.r);
    return expandMark({type: type.toLowerCase(), ...p}) as FigureMark;
  }
  if (type === "Polygon" || type === "Path") {
    const {points, pattern, closed, ...rest} = style;
    const isClosed = type === "Polygon" || closed === true;
    ensure(
      Array.isArray(points) && points.length >= (isClosed ? 3 : 2) && points.length <= 120,
      tr('꼭짓점은 열린 선에 2개, 닫힌 도형에 3개 이상 필요합니다.'),
    );
    ensure(
      pattern === undefined || ["hatch", "dots", "brick", "crosses"].includes(String(pattern)),
      tr('빗금 종류를 확인하세요.'),
    );
    const shape = {
      id: "p",
      knots: points.map(point),
      closed: isClosed,
      strokeWidth: 1.35,
      ...rest,
      ...(pattern ? {pattern: {kind: pattern, spacing: 7, angle: 45}} : {}),
    };
    return {type: "contourDrawing", name: title, ...origin, shapes: [shape]} as FigureMark;
  }
  if (type === "Angle") {
    const {from, to, vertex, fontSize = 18, strokeWidth = 1.3, radius = 24, ...rest} = style;
    const angle = {
      ...rest,
      from: point(from),
      vertex: vertex ? point(vertex) : origin,
      to: point(to),
      radius: extent(radius),
    };
    return {type: "drawingGuide", ...base, fontSize, strokeWidth, angles: [angle]} as FigureMark;
  }
  const {x2, y2, from, to, double, ...rest} = style;
  const a = from ? point(from) : origin,
    b = to ? point(to) : point([x2, y2]);
  ensure(a.x !== b.x || a.y !== b.y, tr('선의 양 끝은 다른 위치에 두세요.'));
  const kind = type === "Arrow" && double ? "double" : type.toLowerCase();
  if (type === "Spring" && rest.coils !== undefined) numberField("감은 수", 7, 1, 100, true).read(rest.coils);
  if (kind === "line" && rest.label === undefined && rest.bend === undefined) {
    const {dash, stroke, strokeWidth} = rest;
    return expandMark({
      type: "rule",
      name: title,
      ...a,
      x2: b.x,
      y2: b.y,
      stroke: stroke ?? "#141414",
      strokeWidth: strokeWidth ?? 1.3,
      ...(dash !== undefined && {strokeDash: dash}),
    }) as FigureMark;
  }
  return {
    type: "drawingGuide",
    ...base,
    fontSize: 18,
    strokeWidth: 1.25,
    guides: [{kind, from: a, to: b, ...rest}],
  } as FigureMark;
}

/** Edits are scoped to existing fields on a fresh local preset. A tool
 * never receives a reference to the user's open document or workspace. */
function replaceField(source: unknown, path: string, value: unknown) {
  const parts = path.split("/").slice(1);
  ensure(path.startsWith("/") && parts.length > 0 && parts.length <= 12, tr('속성은 /parts/0/height 형태로 지정하세요.'));
  let target = source;
  for (const [i, k] of parts.entries()) {
    ensure(
      !blocked.has(k) &&
        !!target &&
        typeof target === "object" &&
        Object.hasOwn(target, k) &&
        (!Array.isArray(target) || /^\d+$/.test(k)),
      tr('{0}에 해당하는 속성이 없습니다.', path),
    );
    const obj = target as Props;
    if (i === parts.length - 1) obj[k] = value;
    else target = obj[k];
  }
}
const blocked = new Set([
  "__proto__",
  "prototype",
  "constructor",
  "type",
  "encode",
  "signal",
  "expr",
  "url",
  "href",
  "marks",
  "image",
  "html",
  "transform",
  "fromData",
  "on",
  "dsl",
  "dataURL",
]);
function safeOverrides(v: unknown) {
  if (Array.isArray(v)) return v.forEach(safeOverrides);
  if (!object(v)) return;
  for (const [k, t] of Object.entries(v)) {
    ensure(!blocked.has(k), tr('{0}는 직접 연결할 수 없습니다.', k));
    if (
      typeof t === "number" &&
      /count|coils|rings|steps|samples|levels|divisions|iterations|segments|rows|columns/i.test(k)
    )
      ensure(Math.abs(t) <= 200, tr('{0}의 반복 수는 200개 이하로 지정하세요.', k));
    safeOverrides(t);
  }
}
export function presetLayer(input: Props, page: Size, create?: PresetFactory) {
  keys(input, ["preset", "at", "x", "y", "set", "bindings", "name"], "전용 요소");
  const {preset, at, x, y, set = {}, bindings = {}, name} = input;
  ensure(
    typeof preset === "string" && Object.hasOwn(presets, preset) && !!create,
    tr('목록에 있는 전용 요소의 이름을 지정하세요.'),
  );
  ensure(object(set) && object(bindings), tr('전용 요소의 설정은 키와 값이 있는 객체입니다.'));
  inspectJson(input);
  safeOverrides(set);
  const pos = at !== undefined ? point(at) : x !== undefined || y !== undefined ? point([x, y]) : undefined;
  const result = expandMark({preset, ...(pos && {at: pos}), set}, create, page);
  ensure(object(result), tr('전용 요소를 만들 수 없습니다.'));
  for (const [path, value] of Object.entries(bindings)) {
    safeOverrides({[path]: value});
    replaceField(result, path, value);
  }
  if (name !== undefined) result.name = shortText("요소 이름", "", 64, 1).read(name);
  return assertFigureSchema({figureVersion: 1, marks: [result]}).marks![0];
}
