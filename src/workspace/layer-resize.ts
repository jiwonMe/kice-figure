import { t } from "../i18n/index.js";
import {trackWidth} from "../graphics/route-stroke.js";
import {scaleMap} from "../maps/map-size.js";
import type {MapObject} from "../maps/map-places.js";
import {markPath, node, parent, type Change, type RecordNode} from "./figure-path.js";
import {canUngroup, includesLayer} from "./layer-selection.js";
import {layerMotion, unionBounds, type LayerBounds, type LayerBox} from "./layer-geometry.js";
import {resizeBounds} from "../drawing/shape-transform.js";

type Point = {x: number; y: number};
type SizeMode = "free" | "uniform";
const zero = {x: 0, y: 0};
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const round = (x: number) => Math.round(x * 1e6) / 1e6;
const lengths = (keys: string) => new Set(keys.split(/\s+/));
const common = lengths(
  "x y x2 y2 dx dy width height corner radius fontSize mathSize emptyLineHeight leading leaderGap circle haloWidth strokeWidth headLength headWidth headSize bend gap",
);
const guides = "baseline extension lead";
const dashes = lengths("dash guideDash groundDash breakDash ropeDash gridDash zeroDash");
const units: Record<string, [number, number | undefined, Set<string>]> = {
  newsClip: [18,1,lengths("paddingX paddingY bandPadding bodyGap blankWidth waveDepth waveLength headlineSize headlineLeading mastheadSize ruleWidth")],
  examDialogue: [18,1,lengths("turnGap indent firstIndent paddingX paddingY blankWidth blankGap")],
  examSpinner: [18,undefined,lengths("rim shadow titleSize")],
  examPresenter: [18,undefined,lengths("")],
  examPaper: [20,1,lengths("pitch margin offset size ringInset roller")],
  sectionSolid: [22, 1.4, lengths("xScale yScale zScale")],
  probabilityKit: [18, 1.15, lengths("size gapX gapY skew depthX depthY offsetX offsetY labelX labelY labelSize indexSize arrowLength arrowGap captionGap tokenStroke shadow")],
  examCard: [18, 1, lengths("paddingX paddingRight paddingY badgeRadius badgeX badgeY blankWidth tailWidth tailBend titleSize titleGap leaderHalo")],
  symbolLegend: [21, undefined, lengths("size spacing tieSpacing indent separatorAt paddingX paddingY")],
  bitmapPlate: [18, 1.2, lengths("size offset halo")],
  drawingGuide: [18, 1.1, lengths(guides)],
  contourDrawing: [23, 1.1, lengths("spacing size phase length dashOffset")],
  routeStrip: [20, 1, lengths("rowGap endRadius stopRadius reach lineWidth paddingX paddingY")],
  terrainProfile: [21, 1.15, lengths("dotRadius guideWidth")],
  seismicMap: [21,1.3,lengths("kmScale dotRadius frameWidth lineWidth paddingX paddingRight paddingY badgeRadius badgeX badgeY blankWidth tailWidth titleSize titleGap leaderHalo")],
  seismicSection: [21,1.15,lengths("kmScale stationX angleRadius depthOffset houseSize sourceSize")],
  gridMap: [20, 1, lengths("cellWidth cellHeight titleSize titleGap unitSize keySize keyX keyGap legendGap dotRadius targetRadius hatchSpacing gridWidth offset length spacing")],
  isolineMap: [20, 1.25, lengths("frameWidth spacing length paddingX rx ry hatchLength hatchSpacing")],
  sedimentSurface: [20, 1.15, lengths("size spacing phase rim")],
  sedimentBlock: [21, 1.28, lengths("depth rise spacing offset run relief rowGap size")],
  strata: [20, 1.18, lengths("endY amplitude wavelength phase startX endX throw center")],
  trajectory: [22, 1.15, lengths("rise sway center length dot")],
  pendulum: [26, 1.22, lengths("length dot offset extension outside ropeWidth square to")],
  suspensionLab: [12, 1, new Set()],
  inclineTrack: [22, 1.12, lengths(guides + " length offset normalOffset lift armWidth pinRadius thickness curl")],
  numberLine: [22, 1.35, lengths("length size offset thickness cap")],
  flowDiagram: [
    22,
    1.32,
    lengths("exitOffset entryOffset separation pairOffset labelGap margin padding secondBend rounding startGap endGap"),
  ],
  radarChart: [17,1,lengths("extend tickLength labelGap minLabelInset tickHalo tickSize gridWidth padding swatchWidth swatchHeight rowHeight")],
  bubbleChart: [17,1,lengths("dotRadius gap amplitude wavelength referenceRadius circleWidth tickLength labelGap minLabelInset tickSize gridWidth breakSize padding guideLength labelSpacing lineWidth center")],
  comboChart: [
    17,
    1,
    lengths(
      "barWidth barGap amplitude wavelength tickLength labelGap minLabelInset categoryGap categoryLeading categorySize tickSize gridWidth swatchWidth swatchHeight rowHeight padding",
    ),
  ],
  columnChart: [
    18,
    1,
    lengths(
      "length valueSize tickLength categoryTickLength gridWidth barWidth columnGap swatchWidth swatchHeight rowHeight padding paddingX amplitude wavelength spacing size phase",
    ),
  ],
  signalPlot: [26, 2.55, lengths("unit length tickLength tickWidth breakSize dot markerWidth breakWidth guideWidth rx ry swatchWidth swatchHeight rowHeight padding")],
  apparatusScene: [
    23,
    0.98,
    lengths(
      guides +
        " depth backWidth skew legs pitch tilt screenSkew offset cornerSize plateHeight columnX columnHeight size spacing foot stem collar startLead endLead reach overhang altitude arc",
    ),
  ],
  particleScene: [22, 1.25, lengths(guides + " signWidth centerDot dot skew length amplitude startGap endGap spacing")],
  manometer: [22, 1.03, lengths(guides + " span bore drop membrane level tickStep offset neck neckWidth")],
  spectrum: [26, 1, lengths("lineWidth")],
  glassware: [
    22,
    1.26,
    lengths(
      "size lift offset tip valveWidth diameter baseWidth baseDepth baseOffset baseGap depth wall neck neckWidth extension bore differenceOffset",
    ),
  ],
  radialDiagram: [23, 1.23, lengths("offset dot elbow")],
  opticalBench: [18, 1.1, lengths(guides + " length at tick dot offset focalLength separation thickness top skew depth head spacing carriage aperture patternGap period phase clearance from to")],
  motionTrack: [26, 1.1, lengths(guides + " at size length offset lift thickness skew turnRadius aperture depth neck wheel post from to baseHeight pitch rim floor centerWidth")],
  table: [18, 1, lengths("rowHeight lineHeight padding gapX gapY digitSpacing cornerRadius blankWidth numberSize numberGap underlineWidth underlineOffset inset insetY offset")],
  verticalText: [16, undefined, lengths("lineHeight wordGap")],
  fraction: [16, 1, lengths("denominatorSize denominatorGap padding")],
};
const primitive = new Set(["rect", "rule", "symbol", "image", "text"]);
const stroke = lengths(
  "strokeDashOffset strokeWidth cornerRadius cornerRadiusTopLeft cornerRadiusTopRight cornerRadiusBottomLeft cornerRadiusBottomRight limit fontSize lineHeight radius",
);
const xKeys = lengths("x x2 xc");
const yKeys = lengths("y y2 yc");
const literal = (ref: RecordNode) => num(ref?.value) && Object.keys(ref).length === 1;
function primitiveMode(m: RecordNode): SizeMode | undefined {
  const enc = m.encode?.update ?? m.encode?.enter;
  if (!enc || Object.keys(m.encode).length !== 1 || !literal(enc.x) || !literal(enc.y)) return;
  for (const [key, ref] of Object.entries(enc)) {
    if (key === "strokeDash") {
      if (!Array.isArray((ref as RecordNode)?.value)) return;
    } else if (
      (stroke.has(key) || xKeys.has(key) || yKeys.has(key) || ["width", "height", "size", "dx", "dy"].includes(key)) &&
      !literal(ref as RecordNode)
    )
      return;
  }
  if (m.type === "rule" && literal(enc.x2) && literal(enc.y2)) return "free";
  if (m.type === "rect" && (literal(enc.width) || literal(enc.x2)) && (literal(enc.height) || literal(enc.y2)))
    return "free";
  if (m.type === "image" && literal(enc.width) && literal(enc.height)) return "uniform";
  if (m.type === "symbol" && literal(enc.size)) return "uniform";
  if (m.type === "text" && literal(enc.fontSize)) return "uniform";
}

function mode(m: RecordNode): SizeMode | undefined {
  if (!m || m.locked || m.from || m.anchor || m.transform) return;
  if (m.type === "group") {
    if (!canUngroup(m)) return;
    let result: SizeMode = m.parameters ? "uniform" : "free";
    for (const child of m.marks) {
      const q = mode(child);
      if (!q) return;
      if (q === "uniform") result = q;
    }
    return result;
  }
  if (primitive.has(m.type)) return primitiveMode(m);
  if (m.type === "koreaMap" || m.type === "worldMap" || m.type === "mathDiagram") return "uniform";
  if (!Object.hasOwn(units, m.type) || !num(m.x) || !num(m.y)) return;
  if (m.type === "glassware" && m.vessels.some((v: RecordNode) => v.contents)) return;
  if (
    m.type === "contourDrawing" &&
    !m.annotations?.length &&
    m.shapes.every((s: RecordNode) => !s.label && !s.pattern)
  )
    return "free";
  return "uniform";
}

// Scale only lengths in drawing units. Keep domain coordinates, time parameters,
// tangent vectors in data units, stop colours and normalized anchors unchanged.
function scaleNative(m: RecordNode, sx: number, sy: number, s: number) {
  const [font, pen, extra] = units[m.type];
  if (m.type === "suspensionLab") {
    m.fontSize ??= m.width / 50;
    m.strokeWidth ??= m.width / 600;
  }
  if(m.type !== "probabilityKit" && m.type !== "gridMap" && m.type !== "examPresenter" && m.type !== "examSpinner")m.fontSize ??= font;
  if (pen != null) m.strokeWidth ??= pen;
  if (m.type === "fraction") m.padding ??= 1;
  if (m.type === "symbolLegend" && m.strokeWidth == null)
    for (const entry of m.entries) if (entry.track) entry.strokeWidth ??= trackWidth(entry);
  if (m.type === "signalPlot") {
    for (const a of [m.xAxis, m.yAxis, ...(m.aux ?? [])]) {
      a.strokeWidth ??= 1.08;
      if (a.ticks?.length) a.tickWidth ??= 0.98;
      if (num(a.offset)) a.offset = round(a.offset * s);
    }
  }
  function visit(object: RecordNode, branch: string) {
    const data = (m.type === "bubbleChart" && branch === "points") || (m.type === "signalPlot" && branch === "series") || (m.type === "bitmapPlate" && branch === "notes");
    for (const [key, value] of Object.entries(object)) {
      if (m.type === "gridMap" && branch === "panels" && (key === "knots" || key === "values" || key === "fills")) continue;
      if (m.type === "isolineMap" && branch === "grid" && key === "values") continue;
      if (key === "colorStops" || (m.type==="sedimentSurface" && key==="sites")) continue;
      if (key === "pattern" && value && typeof value === "object") {
        const pattern = value as RecordNode;
        if (num(pattern.spacing)) {
          pattern.size ??= 1;
          for (const dimension of ["size", "spacing", "pitch", "length", "offset", "phase"])
            if (num(pattern[dimension])) pattern[dimension] = round(s * pattern[dimension]);
          continue;
        }
      }
      if (Array.isArray(value)) {
        if (dashes.has(key) || (m.type === "sedimentBlock" && key === "starts")) object[key] = value.map((v) => round(s * v));
        else for (const item of value) if (item && typeof item === "object") visit(item, branch || key);
      } else if (value && typeof value === "object") visit(value, branch || key);
      else if (num(value)) {
        if (m.type === "manometer" && branch === "flasks" && key === "level") continue;
        if ((m.type === "motionTrack" || m.type === "opticalBench") && branch === "annotations" && key === "at") continue;
        if (data && (key === "x" || key === "y")) continue;
        if (m.type === "signalPlot" && branch === "guides" && ["baseline", "extension", "lead"].includes(key))
          object[key] = round(value * s);
        else if (common.has(key) || extra.has(key)) {
          const k = key === "x" ? sx : key === "y" ? sy : s;
          object[key] = round(value * k);
        }
      }
    }
  }
  visit(m, "");
}
function changeMark(m: RecordNode, sx: number, sy: number, offset: Point) {
  const s = Math.sqrt(sx * sy);
  const tx = (x: number) => round(x * sx + offset.x),
    ty = (y: number) => round(y * sy + offset.y);
  if (m.type === "group") {
    const enc = ((m.encode ??= {}).update ??= {});
    enc.x = {value: tx(enc.x?.value ?? 0)};
    enc.y = {value: ty(enc.y?.value ?? 0)};
    if (m.parameters) m.parameters.scale *= s;
    for (const child of m.marks) changeMark(child, sx, sy, zero);
  } else if (primitive.has(m.type)) {
    const enc = m.encode.update ?? m.encode.enter;
    for (const [key, ref] of Object.entries(enc) as [string, RecordNode][]) {
      const v = ref.value;
      if (xKeys.has(key)) ref.value = tx(v);
      else if (yKeys.has(key)) ref.value = ty(v);
      else if (key === "width" || key === "dx") ref.value = round(v * sx);
      else if (key === "height" || key === "dy") ref.value = round(v * sy);
      else if (key === "size") ref.value = round(v * sx * sy);
      else if (key === "strokeDash") ref.value = v.map((n: number) => round(n * s));
      else if (stroke.has(key)) ref.value = round(v * s);
    }
  } else {
    const x = tx(m.x),
      y = ty(m.y);
    if (m.type === "koreaMap" || m.type === "worldMap") Object.assign(m, scaleMap(m as MapObject, s));
    else if (m.type === "mathDiagram") m.width = round(m.width * s);
    else scaleNative(m, sx, sy, s);
    m.x = x;
    m.y = y;
  }
}

/** Uniform placement for a measured layer. The frame is in page coordinates,
 * even when the source lives under a translated group. */
export function placeInFrame<T extends RecordNode>(m:T,from:LayerBox,to:LayerBox,origin:Point):T {
  const sx=to.w/from.w, sy=to.h/from.h;
  if (!mode(m) || ![sx,sy,to.x,to.y].every(num) || sx <= 0 || Math.abs(sx-sy)>1e-5)
    throw new RangeError(t('이 레이어는 크기를 맞춰 배치할 수 없습니다.'));
  const copy=structuredClone(m);
  changeMark(copy,sx,sy,resizeOffset(from,to,origin));
  return copy;
}

/** Apply the same scale as a uniform resize when arranging native chart panels. */
export function scaleChart<T extends import("../charts/column-types.js").ColumnChartMark | import("../charts/combo-types.js").ComboChartMark | import("../earth/isoline/types.js").IsolineMapMark>(m:T,s:number):T{
 const copy=structuredClone(m);
 if(s!==1)changeMark(copy,s,s,zero);
 return copy;
}

export function parentOrigin(doc: unknown, id: string) {
  let x = 0,
    y = 0;
  for (let p = parent(id); p; p = parent(p)) {
    const g = node(doc, p);
    if (!g || g.locked || g.type !== "group" || !canUngroup(g)) return;
    x += g.encode?.update?.x?.value ?? 0;
    y += g.encode?.update?.y?.value ?? 0;
  }
  return {x, y};
}

export type LayerResize = {
  frame: LayerBox;
  uniform: boolean;
  items: {id: string; origin: Point}[];
  single?: boolean;
  apply: (to: LayerBox) => Change[];
};
export function layerResize(doc: unknown, ids: string[], bounds: LayerBounds): LayerResize | undefined {
  if (!ids.length) return;
  const selected = new Set(ids);
  if (selected.size !== ids.length) return;
  const items: {id: string; origin: Point}[] = [];
  const boxes: LayerBox[] = [];
  let uniform = false;
  for (const id of ids) {
    const box = bounds.get(id),
      origin = parentOrigin(doc, id),
      kind = mode(node(doc, id));
    if (!box || !origin || !kind || includesLayer(parent(id), selected)) return;
    if (kind === "uniform") uniform = true;
    boxes.push(box);
    items.push({id, origin});
  }
  const frame = unionBounds(boxes);
  if (frame.w <= 0 || frame.h <= 0) return;
  const apply = (to: LayerBox): Change[] => {
    const sx = to.w / frame.w,
      sy = to.h / frame.h;
    if (![sx, sy, to.x, to.y].every(num) || Math.min(sx, sy) <= 0 || (uniform && Math.abs(sx - sy) > 1e-5)) return [];
    if (sx === 1 && sy === 1) {
      if (to.x === frame.x && to.y === frame.y) return [];
      return layerMotion(doc, ids)?.(to.x - frame.x, to.y - frame.y) ?? [];
    }
    return items.map(({id, origin}) => {
      const next = structuredClone(node(doc, id));
      changeMark(next, sx, sy, resizeOffset(frame, to, origin));
      return [markPath(id), next];
    });
  };
  return {frame, uniform, items, apply, single: ids.length === 1 && node(doc, ids[0]).type !== "group"};
}
export function resizeOffset(from: LayerBox, to: LayerBox, origin: Point) {
  return {
    x: to.x - origin.x - ((from.x - origin.x) * to.w) / from.w,
    y: to.y - origin.y - ((from.y - origin.y) * to.h) / from.h,
  };
}
export function dragResize(
  plan: LayerResize,
  sx: number,
  sy: number,
  dx: number,
  dy: number,
  shift = false,
  alt = false,
  precise = false,
) {
  const frame = plan.frame;
  if (!precise) {
    const n = alt ? 2 : 1;
    if (sx && dx) dx = (sx * (Math.round(frame.w + n * sx * dx) - frame.w)) / n;
    if (sy && dy) dy = (sy * (Math.round(frame.h + n * sy * dy) - frame.h)) / n;
  }
  return resizeBounds(frame, sx, sy, dx, dy, plan.uniform || shift, alt);
}

/** Keep the chosen point fixed while changing numeric dimensions. */
export function sizeAt(box: LayerBox, w: number, h: number, anchor = 0): LayerBox {
  return {x: box.x + ((box.w - w) * (anchor % 3)) / 2, y: box.y + ((box.h - h) * Math.floor(anchor / 3)) / 2, w, h};
}
export function fitInside(box: LayerBox, page: {width: number; height: number}): LayerBox {
  const pad = Math.min(12, Math.min(page.width, page.height) / 16);
  const factor = Math.min((page.width - 2 * pad) / box.w, (page.height - 2 * pad) / box.h);
  const w = box.w * factor,
    h = box.h * factor;
  return {x: (page.width - w) / 2, y: (page.height - h) / 2, w, h};
}
