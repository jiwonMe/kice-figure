import { t as tr } from "../i18n/index.js";
import { t } from "../i18n/index.js";
import {canPick, construct, ready, type Hit, type Tool} from "./construction.js";
import {coordinates} from "./coordinates.js";
import type {MathInspection, MathScene} from "./types.js";
import {pathKinds, type Source} from "./source.js";
import {external} from "./motion/local.js";
import {numericExpression} from "../workspace/numeric-expression.js";

type Drawing = {inspection: MathInspection; scene: Pick<MathScene, "width" | "height">};

/** Use the same ordered model-space hits for the canvas and the studio.
 * Preserve point IDs so subsequent moves update dependent objects. */
export function hitsFromSelection(source: Source, view: Drawing, ids: string[], tool: Tool): Hit[] {
  const {inspection, scene} = view;
  if (!inspection.frame) return [];
  const c = coordinates(inspection.frame, scene);
  const hits: Hit[] = [];
  for (const id of ids) {
    if (!canPick(source, tool, hits, id)) return [];
    const p = inspection.points[id];
    hits.push({
      ...(p ? c.world(p) : {x: 0, y: 0}),
      id,
      ...(!p && pathKinds.has(source.byId.get(id)?.kind ?? "") ? {t: 0.5} : {}),
    });
  }
  return (tool === "polygon" ? hits.length >= 3 : ready(tool, hits, source)) ? hits : [];
}

export function pointTools(count: number): Tool[] {
  if (count === 2)
    return [
      "segment",
      "midpoint",
      "division",
      "externalDivision",
      "line",
      "dashed",
      "vector",
      "circle",
      "ray",
      "rotate",
    ];
  if (count === 3)
    return [
      "triangle",
      "centroid",
      "foot",
      "reflect",
      "angle",
      "right",
      "bisector",
      "orthocenter",
      "circumcircle",
      "incircle",
      "parallel",
      "perpendicular",
    ];
  return count > 3 ? ["polygon"] : [];
}

export function rolesOf(tool: Tool, names: string[]) {
  const [a, b, c] = names;
  switch (tool) {
    case "angle":
    case "right":
    case "bisector":
      return tr("∠{0} · 꼭짓점 {1}", a + b + c, b);
    case "foot":
    case "reflect":
    case "parallel":
    case "perpendicular":
      return tr("기준점 {0} · 기준선 {1}", a, b + c);
    case "rotate":
      return tr("{0} 회전 · 중심 {1}", a, b);
    case "circle":
      return tr("중심 {0} · 지나는 점 {1}", a, b);
    case "division":
    case "externalDivision":
      return tr("{0}에서 시작 · {1} 방향", a, b);
    case "vector":
    case "ray":
      return tr("시작점 {0} · 방향 {1}", a, b);
    case "polygon":
      return names.join(" → ") + " → " + a;
    default:
      return names.join(" · ");
  }
}

type Settings = {label?: boolean; marker?: boolean; m?: string; n?: string; angle?: string};

export function buildWithPoints(
  dsl: string,
  source: Source,
  view: Drawing,
  ids: string[],
  tool: Tool,
  options: Settings = {},
) {
  if (!pointTools(ids.length).includes(tool)) throw Error(t('도구에 필요한 점을 선택하세요.'));
  const hits = hitsFromSelection(source, view, ids, tool);
  if (!hits.length || new Set(ids).size !== ids.length) throw Error(t('서로 다른 점을 선택하세요.'));
  const [a, b, c] = hits;
  if (hits.length < 4 && hits.some((p, i) => hits.slice(i + 1).some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-8)))
    throw Error(t('겹친 두 점을 먼저 떨어뜨려 주세요.'));
  if (
    c &&
    hits.length === 3 &&
    !["centroid", "parallel", "perpendicular"].includes(tool) &&
    Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) < 1e-9
  )
    throw Error(t('한 직선 위에 있는 세 점으로는 만들 수 없습니다.'));

  const dividing = tool === "division" || tool === "externalDivision";
  const ratio: [number, number] | undefined = dividing
    ? [numericExpression(options.m ?? "2") ?? NaN, numericExpression(options.n ?? "1") ?? NaN]
    : undefined;
  const angle = tool === "rotate" ? numericExpression(options.angle ?? "60") : undefined;
  if (tool === "rotate" && angle === undefined) throw Error(t('회전각에 숫자나 계산식을 입력하세요.'));

  // Return existing constructions as selectable results. Never stack
  // another copy of a visible centre or vertex just to make it editable.
  const [first, second] = ids;
  for (const row of source.rows) {
    const note = source.notes.get(row.id)?.fields;
    if (note?.visible === "false" || note?.isGuide === "true") continue;
    const p = row.positional,
      f = row.fields;
    const same = p[0] === first && p[1] === second,
      reverse = p[0] === second && p[1] === first;
    if (
      (tool === "midpoint" && row.kind === "MidPoint" && (same || reverse)) ||
      (tool === "circle" && row.kind === "Circle" && f.center === first && f.through === second) ||
      (ratio &&
        ratio.every((v) => Number.isFinite(v) && v > 0) &&
        row.kind === "Division" &&
        external(row) === (tool === "externalDivision") &&
        ((same && +f.m * ratio[1] === +f.n * ratio[0]) || (reverse && +f.m * ratio[0] === +f.n * ratio[1]))) ||
      (ids.length === 3 &&
        ((tool === "centroid" && row.kind === "Centroid") ||
          (tool === "circumcircle" && row.kind === "Circumcircle") ||
          (tool === "orthocenter" && row.kind === "Orthocenter")) &&
        ids.every((id) => p.includes(id)))
    )
      return {dsl, ids: [row.id]};
  }
  return construct(dsl, tool, hits, {ratio, angle, label: options.label, marker: options.marker, reuse: true});
}
