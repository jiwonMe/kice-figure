import { t as tr } from "../i18n/index.js";
import {
  appendDeclarations,
  formatFields,
  formatRow,
  pointKinds,
  pointLabel,
  pathKinds,
  quote,
  readSource,
  tidy,
  type Fields,
  type Source,
} from "./source.js";
import {drawCylinder, cylinderRim} from "./spatial/rims.js";
import {axisPath} from "./axes.js";
import type {Edit} from "./edit.js";
import {length} from "./coordinates.js";
import type {Vec} from "./types.js";

export const toolNames = {
  select: "선택",
  point: "점",
  pointOn: "경로 위의 점",
  midpoint: "중점",
  division: "내분점",
  externalDivision: "외분점",
  intersect: "교점",
  foot: "수선의 발",
  centroid: "무게중심",
  orthocenter: "수심",
  reflect: "대칭점",
  rotate: "회전한 점",
  segment: "선분",
  line: "직선",
  ray: "반직선",
  vector: "벡터",
  dashed: "점선",
  parallel: "평행선",
  perpendicular: "수직선",
  bisector: "각의 이등분선",
  tangent: "접선",
  triangle: "삼각형",
  polygon: "다각형",
  circle: "원",
  arc: "호",
  circumcircle: "외접원",
  incircle: "내접원",
  ellipse: "타원",
  cylinder: "원기둥",
  hyperbola: "쌍곡선",
  parabola: "포물선",
  angle: "각",
  right: "직각",
  projectX: "x축으로 투영",
  projectY: "y축으로 투영",
  fill: "회색 음영",
  hatch: "빗금",
  text: "글자",
  formula: "수식",
} as const;
export const tools = Object.fromEntries(
  Object.entries(toolNames).map(([k, v]) => [k, tr(v)]),
) as Record<keyof typeof toolNames, string>;
export type Tool = keyof typeof toolNames;
export type Hit = Vec & {id?: string; t?: number; withPath?: string; tolerance?: number};
export type Slot = "point" | "base" | "path" | "seed";
export function nextSlot(tool: Tool, count: number): Slot {
  if (["fill", "hatch", "text", "formula"].includes(tool)) return "seed";
  if (tool === "pointOn" || tool === "intersect" || (tool === "tangent" && count === 1)) return "path";
  if (count === 1 && ["foot", "parallel", "perpendicular", "reflect", "parabola"].includes(tool)) return "base";
  return "point";
}
export function ready(tool: Tool, hits: Hit[], source?: Source) {
  switch (tool) {
    case "select":
    case "polygon":
      return false;
    case "point":
    case "pointOn":
    case "fill":
    case "hatch":
    case "text":
    case "formula":
    case "projectX":
    case "projectY":
      return hits.length === 1;
    case "angle":
    case "right":
    case "triangle":
    case "bisector":
    case "centroid":
    case "orthocenter":
    case "circumcircle":
    case "incircle":
    case "ellipse":
    case "cylinder":
    case "hyperbola":
      return hits.length === 3;
    case "foot":
    case "perpendicular":
    case "parallel":
    case "reflect":
    case "parabola":
      return (
        hits.length === 3 ||
        (hits.length === 2 && !!hits[1].id && (source ? isBase(source, hits[1].id) : hits[1].t !== undefined))
      );
    default:
      return hits.length === 2;
  }
}
export function instruction(tool: Tool, n: number) {
  if (tool === "select") return tr("점을 드래그해 이동 · 라벨은 더블클릭 · Shift로 여러 개 선택");
  if (tool === "point") return tr("작도판을 클릭해 점 놓기 · 곡선을 클릭하면 경로에 연결");
  if (tool === "pointOn") return tr("점이 놓일 경로나 곡선을 클릭하세요");
  if (tool === "polygon") return n > 2 ? tr("첫 점을 누르거나 Enter로 다각형 닫기") : tr("꼭짓점을 순서대로 선택하세요");
  if (tool === "intersect")
    return n ? tr("다른 경로나 좌표축을 선택하세요") : tr("교점을 클릭하거나 두 경로를 차례로 선택하세요 · 좌표축 포함");
  if (tool === "tangent") return n ? tr("원을 선택하거나 함수 또는 이차곡선 선택") : tr("접선을 그을 바깥 점 선택");
  if (["projectX", "projectY"].includes(tool)) return tr("투영할 점 선택 · 점선과 발을 함께 그립니다");
  if (["text", "formula"].includes(tool)) return tr("작도판에서 입력할 위치를 클릭하세요");
  if (["fill", "hatch"].includes(tool)) return tr("색칠할 닫힌 영역의 안쪽을 클릭하세요");
  if (["circle", "arc"].includes(tool)) return n ? tr("원이 지날 점 선택") : tr("중심을 클릭하세요");
  if (tool === "cylinder")
    return [
      tr("윗면과 왼쪽 모선이 만나는 점 선택"),
      tr("아래 밑면과 오른쪽 모선이 만나는 점 선택"),
      tr("아래 밑면의 맨 아래를 클릭해 타원의 깊이 정하기"),
    ][n];
  if (["ellipse", "hyperbola"].includes(tool)) return [tr("한 초점 선택"), tr("다른 초점 선택"), tr("곡선이 지날 점 선택")][n];
  if (["angle", "right", "bisector"].includes(tool))
    return [tr("각의 한 변 위의 점 선택"), tr("각의 꼭짓점 선택"), tr("나머지 변 위의 점 선택")][n];
  if (["foot", "parallel", "perpendicular", "reflect", "parabola"].includes(tool))
    return [
      tool === "parabola" ? tr("초점을 선택하세요") : tr("기준이 될 점 선택"),
      tr("기준 선을 클릭하거나 두 점 중 첫 점 선택"),
      tr("기준 선의 두 번째 점 선택"),
    ][n];
  if (tool === "division" || tool === "externalDivision")
    return n ? tr("두 번째 점 선택 · 처음 비율은 2 ∶ 1") : tr("비율의 기준이 될 첫 번째 점 선택");
  if (tool === "rotate") return n ? tr("회전 중심 선택") : tr("회전할 점 선택");
  return tr("{0}번째 점을 놓거나 기존 점 선택 · Shift로 방향 고정", n + 1);
}

const baseKinds = new Set(["Line", "Segment", "Vector", "Ray"]);
export function isBase(s: Source, id: string) {
  return baseKinds.has(s.byId.get(id)?.kind ?? "");
}
export function canPick(s: Source, tool: Tool, prior: Hit[], id: string) {
  if (tool === "intersect" && axisPath(s, id)) return true;
  const q = s.byId.get(id);
  if (!q) return false;
  const slot = nextSlot(tool, prior.length);
  if (slot === "seed") return false;
  if (slot === "point") return pointKinds.has(q.kind) || (tool === "point" && pathKinds.has(q.kind));
  if (slot === "path") return pathKinds.has(q.kind);
  return pointKinds.has(q.kind) || isBase(s, id);
}
export function pointName(used: Set<string>, preferred?: string) {
  if (preferred && !used.has(preferred)) return preferred;
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") if (!used.has(c)) return c;
  let i = 1;
  while (used.has("P" + i)) i++;
  return "P" + i;
}
type Options = {
  label?: boolean;
  reuse?: boolean;
  marker?: boolean;
  index?: number;
  angle?: number;
  text?: string;
  ratio?: [number, number];
  t?: number;
};
export function construct(dsl: string, tool: Tool, hits: Hit[], options: Options = {}): Edit {
  const source = readSource(dsl);
  if (tool === "point" && hits[0]?.id && pathKinds.has(source.byId.get(hits[0].id)?.kind ?? "")) tool = "pointOn";
  if (tool === "select" || (tool === "polygon" ? hits.length < 3 : !ready(tool, hits, source)))
    throw Error(tr('필요한 점이나 경로를 먼저 선택하세요.'));
  if (tool === "cylinder") return drawCylinder(dsl, hits);
  const objects: string[] = [],
    notes: string[] = [];
  const ids = new Set(source.byId.keys());
  function unique(base: string) {
    let name = base,
      i = 2;
    while (ids.has(name)) name = base + i++;
    ids.add(name);
    return name;
  }
  function note(name: string, kind: string, args: string[], fields: Fields) {
    const id = unique(name);
    notes.push(id + ": " + kind + "(" + formatFields({visible: true, ...fields}, args) + ")");
    return id;
  }
  function annotate(id: string, f: Fields) {
    return note("ann_" + id, "Annotation", [id], f);
  }
  function add(base: string, kind: string, args: string[], fields: Fields = {}, bracket = false) {
    const id = unique(base);
    objects.push(id + ": " + kind + (bracket ? "[" : "(") + formatFields(fields, args) + (bracket ? "]" : ")"));
    return id;
  }
  function point(kind: string, args: string[], fields: Fields = {}, letter?: string, direction?: string, show = true) {
    const id = add(pointName(ids, letter), kind, args, fields);
    const position = direction ?? "top";
    const alone = tool === "point" || tool === "pointOn";
    const independent =
      ["MidPoint", "Division", "ReflectPoint", "Centroid", "Orthocenter"].includes(kind) ||
      (kind === "RotatePoint" && tool === "rotate");
    const marker = alone || (kind !== "FreePoint" && (options.marker ?? independent));
    annotate(id, {
      pointSize: marker ? 2 : 0,
      ...(show &&
        options.label !== false && {label: quote(pointLabel(id)), labelPosition: quote(position), labelDistance: 12}),
    });
    return id;
  }
  function connect(a: string, b: string, kind = "Segment", dashed = false) {
    if (a === b) throw Error(tr('서로 다른 두 점을 선택하세요.'));
    if (options.reuse) {
      const match = source.rows.find((q) => {
        if (q.kind !== kind) return false;
        const note = source.notes.get(q.id)?.fields;
        if (note?.visible === "false" || note?.isGuide === "true" || !!note?.lineDash !== dashed) return false;
        const [u, v] = q.positional[0]?.split(/\s*->\s*/u) ?? [];
        return (a === u && b === v) || ((kind === "Segment" || kind === "Line") && a === v && b === u);
      });
      if (match) return match.id;
    }
    const id = add(a + b, kind, [a + " -> " + b]);
    if (dashed) annotate(id, {lineDash: "[4,3]"});
    return id;
  }
  function done(...selection: string[]): Edit {
    if (!objects.length && !notes.length) return {dsl, ids: selection};
    return {dsl: appendDeclarations(dsl, objects, notes), ids: selection};
  }
  const seed = hits[0];
  if (tool === "text" || tool === "formula") {
    const name = note("text", "Text", [], {
      x: tidy(seed.x),
      y: tidy(seed.y),
      text: quote(options.text ?? (tool === "text" ? "텍스트" : "$x$")),
      isLatex: tool === "formula",
    });
    return {...done(name), rename: name};
  }
  if (tool === "fill" || tool === "hatch") {
    return done(
      note("shade", "FillRegion", [], {
        seedX: tidy(seed.x),
        seedY: tidy(seed.y),
        fillColor: 0,
        fillOpacity: tool === "fill" ? 0.16 : 1,
        ...(tool === "hatch" && {pattern: '"hatch"'}),
      }),
    );
  }
  const center = hits.reduce((p, h) => ({x: p.x + h.x / hits.length, y: p.y + h.y / hits.length}), {x: 0, y: 0});
  const pts = hits.map(({x, y, id}, i) => {
    if (id) {
      if (!canPick(source, tool, hits.slice(0, i), id)) throw Error(instruction(tool, i));
      return tool === "intersect" ? (axisPath(source, id)?.expression ?? id) : id;
    }
    if (nextSlot(tool, i) === "path") throw Error(instruction(tool, i));
    const direction = Math.atan2(y - center.y, x - center.x);
    const side =
      hits.length > 1
        ? ["right", "top-right", "top", "top-left", "left", "bottom-left", "bottom", "bottom-right"][
            (Math.round((direction * 4) / Math.PI) + 8) % 8
          ]
        : "top";
    const pole = i === 0 && ["circle", "arc"].includes(tool);
    return point(
      "FreePoint",
      [String(tidy(x)), String(tidy(y))],
      {},
      pole ? "O" : undefined,
      pole ? "bottom-left" : side,
    );
  });
  if (new Set(pts).size !== pts.length) throw Error(tr('서로 다른 점이나 경로를 선택하세요.'));
  const [a, b, c] = pts,
    ba = source.byId.get(b);
  const base = ba && baseKinds.has(ba.kind) ? ba.positional[0] : b + " -> " + c;
  const index = options.index ?? 0;
  switch (tool) {
    case "point":
      return done(a);
    case "pointOn":
      return done(
        point("PointOnPath", [a], {t: tidy(options.t ?? seed.t ?? 0.5)}, cylinderRim(source, a) ? undefined : "P", "top-right"),
      );
    case "line":
    case "ray":
    case "vector":
    case "segment":
    case "dashed":
      return done(
        connect(
          a,
          b,
          tool === "line" ? "Line" : tool === "ray" ? "Ray" : tool === "vector" ? "Vector" : "Segment",
          tool === "dashed",
        ),
      );
    case "triangle":
    case "polygon":
      return done(...pts.map((p, i) => connect(p, pts[(i + 1) % pts.length])));
    case "circle":
      return done(add("c", "Circle", [], {center: a, through: b}));
    case "arc": {
      const end = point("RotatePoint", [b + " about " + a], {angle: options.angle ?? 90}, undefined, "top");
      return done(add("arc", "Arc", [], {center: a, start: b, end, direction: "ccw"}));
    }
    case "circumcircle":
      return done(add("c", "Circumcircle", pts, {}, true));
    case "incircle":
      return done(add("c", "Incircle", [a + " -> " + b, b + " -> " + c, c + " -> " + a], {}, true));
    case "ellipse":
    case "hyperbola":
      return done(add("curve", tool === "ellipse" ? "Ellipse" : "Hyperbola", [], {focus1: a, focus2: b, through: c}));
    case "parabola":
      return done(add("curve", "QuadraticFD", [], {focus: a, directrix: base}));
    case "rotate":
      return done(point("RotatePoint", [a + " about " + b], {angle: options.angle ?? 60}, "P"));
    case "reflect":
      return done(point("ReflectPoint", [a + " across " + base], {}, "P"));
    case "parallel":
    case "perpendicular":
      return done(add("l", tool === "parallel" ? "ParallelLine" : "PerpendicularLine", [a, base]));
    case "bisector":
      return done(add("l", "AngleBisector", pts, {kind: "internal"}));
    case "centroid":
    case "orthocenter":
      return done(
        point(
          tool === "centroid" ? "Centroid" : "Orthocenter",
          pts,
          {},
          tool === "centroid" ? "G" : "H",
          "bottom-right",
        ),
      );
    case "midpoint":
      return done(point("MidPoint", pts, {}, "M", "bottom"));
    case "division":
    case "externalDivision": {
      const [m, n] = options.ratio ?? [2, 1];
      const external = tool === "externalDivision";
      if (![m, n].every((v) => v > 0 && Number.isFinite(v))) throw Error(tr('비율에 양수를 입력하세요.'));
      if (external && m === n) throw Error(tr('외분비의 두 값은 서로 달라야 합니다.'));
      return done(point("Division", pts, {m, n, kind: external ? "external" : "internal"}, "M", "bottom"));
    }
    case "intersect":
      return done(point("Intersect", pts, {index}, "P", "top-right"));
    case "projectX":
    case "projectY":
    case "foot": {
      const axis = tool === "foot" ? null : tool === "projectX" ? "x" : "y";
      if (axis && !source.meta.has("axes")) throw Error(tr('먼저 좌표축을 켜세요.'));
      const anchor = axis ? "Axis(" + axis + ")" : base;
      const h = point("Projection", [a + " onto " + anchor], {}, "H", axis === "y" ? "left" : "bottom");
      connect(a, h, "Segment", true);
      if (!axis)
        note("right", "AngleAnnotation", [a, h, base.split("->")[1].trim()], {markKind: '"right"', radius: 17});
      return done(h);
    }
    case "tangent": {
      const type = ba?.kind;
      if (!ba || !type) throw Error(tr('접선을 그을 경로를 선택하세요.'));
      let kind: string,
        arg: string = b;
      if (type === "Circle" || type === "QuadraticFD") {
        kind = type === "Circle" ? "Tangent" : "QuadFDTangent";
        arg = formatRow({...ba, comment: ""}).split(": ")[1];
      } else if (["Function", "FunctionGraph"].includes(type)) kind = "FuncTangent";
      else if (["Ellipse", "Hyperbola", "Conic5"].includes(type)) kind = "ConicTangent";
      else if (type === "Quadratic") kind = "QuadTangent";
      else throw Error(tr('원, 함수 그래프 또는 이차곡선을 선택하세요.'));
      const t = point(kind, [a, arg], {index}, "T", "top-right");
      connect(a, t);
      return done(t);
    }
    case "right":
    case "angle": {
      const [p, v, q] = hits;
      const span = length(p, v) * length(v, q);
      if (span < 1e-8) throw Error(tr('각을 이루는 세 점을 확인하세요.'));
      if (tool === "right" && Math.abs((p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)) / span > 1e-4)
        throw Error(tr('직각이 아닙니다. 수선의 발을 작도하거나 각 도구를 사용하세요.'));
      return done(
        note(
          "angle",
          "AngleAnnotation",
          pts,
          tool === "right"
            ? {markKind: '"right"', radius: 18}
            : {radius: 34, label: quote(options.text ?? "$\\theta$"), isLatex: true},
        ),
      );
    }
  }
}
