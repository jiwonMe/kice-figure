import { t } from "../i18n/index.js";
import type {GroupMark, Mark} from "vega";
import {koreaLayout, koreaRegions, provinces, regionMembers} from "./korea-geography.js";
import {localFrame, insideFrame, cornerOf} from "./enlargement-frame.js";
import type {DetailBox, DetailPoint} from "./world-enlargement.js";
import type {KoreaMapMark} from "./korea-map.js";

export interface DistrictView extends DetailBox {
  province: string;
  padding?: number;
  cornerRadius?: number;
  strokeWidth?: number;
  frameWidth?: number;
  fontSize?: number;
  sourceFrame?: boolean;
  sourceBoundaries?: boolean;
  /** Fixed position along a side of the window. Omit to follow the nearest point. */
  dock?: {side: "top" | "right" | "bottom" | "left"; at: number};
  /** Full width at the base of the arrowhead. Zero removes the arrow. */
  arrowWidth?: number;
  /** Signed displacement of the midpoint as a fraction of the link's length. */
  bend?: number;
  regions?: KoreaMapMark["regions"];
  rivers?: KoreaMapMark["rivers"];
}

export function possibleDistricts(m: KoreaMapMark) {
  const ids = new Set(koreaRegions(m).map((r) => r.id.slice(0, 2)));
  return provinces.filter((p) => ids.has(p.id));
}

export function newDistrictView(m: KoreaMapMark, province = possibleDistricts(m)[0]?.id): DistrictView {
  const k = Math.min(m.width * 0.41, m.height * 0.48);
  const gap = k * 0.04;
  const y = Math.max(
    gap,
    ...(m.insets ?? [])
      .filter((q) => q.x + q.width > m.width - k - gap && q.y < m.height / 2)
      .map((q) => q.y + q.height + gap),
  );
  return {
    province,
    x: m.width - k - gap,
    y: Math.min(m.height - k * 0.84 - gap, y),
    width: k,
    height: k * 0.84,
    cornerRadius: k * 0.04,
    arrowWidth: k * 0.09,
    frameWidth: k * 0.006,
  };
}

// One local coordinate system for Vega, SVG hit regions and the district list.
// A window is a new auto-fit, independent of any rotation or pan on the mainland.
export function districtMap(m: KoreaMapMark, q: DistrictView): KoreaMapMark {
  if (!possibleDistricts(m).some((p) => p.id === q.province)) throw Error(t('확대할 시도가 본지도 범위에 없습니다.'));
  if (q.regions?.some((r) => !r.id.startsWith(q.province))) throw Error(t('확대도에 속하지 않는 시군구가 있습니다.'));
  const size = Math.min(q.width, q.height);
  const inset = Math.min(size * 0.46, Math.max(q.padding ?? size * 0.04, cornerOf(q) * (1 - Math.SQRT1_2)));
  return {
    type: "koreaMap",
    level: "district",
    ...(m.symbolDescriptions && {symbolDescriptions: true}),
    province: q.province,
    x: q.x + inset,
    y: q.y + inset,
    width: q.width - 2 * inset,
    height: q.height - 2 * inset,
    stroke: m.stroke,
    landFill: m.landFill,
    strokeWidth: q.strokeWidth ?? m.strokeWidth,
    fontSize: q.fontSize ?? (m.fontSize ?? 18) * 0.69,
    detail: m.detail,
    islandMinKm2: m.islandMinKm2,
    regions: q.regions,
    categories: m.categories && {...m.categories, legend: undefined},
    rivers: q.rivers,
  };
}

type Frame = DetailBox & {cornerRadius?: number};
const center = (q: DetailBox) => ({x: q.x + q.width / 2, y: q.y + q.height / 2});
function closest(q: Frame, p: DetailPoint) {
  const r = cornerOf(q),
    x = Math.max(q.x + r, Math.min(p.x, q.x + q.width - r)),
    y = Math.max(q.y + r, Math.min(p.y, q.y + q.height - r));
  const d = Math.hypot(p.x - x, p.y - y);
  return d ? {x: x + (r * (p.x - x)) / d, y: y + (r * (p.y - y)) / d} : {x, y};
}

export function districtDock(q: DistrictView, p: DetailPoint): NonNullable<DistrictView["dock"]> {
  const r = cornerOf(q);
  const x = Math.min(q.width - r, Math.max(r, p.x - q.x)),
    y = Math.min(q.height - r, Math.max(r, p.y - q.y));
  const edges = [
    {side: "left", at: y / q.height, d: Math.hypot(p.x - q.x, p.y - q.y - y)},
    {side: "right", at: y / q.height, d: Math.hypot(p.x - q.x - q.width, p.y - q.y - y)},
    {side: "top", at: x / q.width, d: Math.hypot(p.y - q.y, p.x - q.x - x)},
    {side: "bottom", at: x / q.width, d: Math.hypot(p.y - q.y - q.height, p.x - q.x - x)},
  ] as const;
  const {side, at} = edges.reduce((a, b) => (a.d <= b.d ? a : b));
  return {side, at: +at.toFixed(6)};
}
function dockingPoint(q: DistrictView, dock: NonNullable<DistrictView["dock"]>) {
  const r = cornerOf(q);
  const along = (size: number) => Math.min(size - r, Math.max(r, size * dock.at));
  const {side} = dock;
  return {
    x: q.x + (side === "left" ? 0 : side === "right" ? q.width : along(q.width)),
    y: q.y + (side === "top" ? 0 : side === "bottom" ? q.height : along(q.height)),
  };
}

export function districtLink(m: KoreaMapMark, q: DistrictView) {
  const b = koreaLayout(m).provinceBounds(q.province);
  if (!b) return;
  const pad = Math.min(b.width, b.height) * 0.07;
  const box = {x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad, cornerRadius: pad * 2};
  const source = q.sourceFrame ? box : undefined;
  if (insideFrame(q, center(b))) return {source};
  const end = q.dock ? dockingPoint(q, q.dock) : closest(q, center(b));
  if (insideFrame(box, end)) return {source};
  const a = q.sourceFrame ? closest(box, end) : center(b);
  const x = end.x - a.x,
    y = end.y - a.y,
    d = Math.hypot(x, y);
  const width = Math.min(q.arrowWidth ?? q.width * 0.09, d * 0.34);
  if (d < 0.001 || width <= 0) return {source};
  const bend = q.bend ?? 0.16;
  const grip = {x: (a.x + end.x) / 2 - bend * y, y: (a.y + end.y) / 2 + bend * x};
  const ctrl = {x: (a.x + end.x) / 2 - 2 * bend * y, y: (a.y + end.y) / 2 + 2 * bend * x};
  const length = Math.hypot(end.x - ctrl.x, end.y - ctrl.y);
  const ux = (end.x - ctrl.x) / length,
    uy = (end.y - ctrl.y) / length;
  const base = {x: end.x - width * ux, y: end.y - width * uy};
  const edge = (k: number) => [base.x - k * width * uy, base.y + k * width * ux].join(",");
  const control = (k: number) => [ctrl.x - (k * width * y) / d, ctrl.y + (k * width * x) / d].join(",");
  const path = `M${a.x},${a.y}Q${control(0.11)} ${edge(0.21)}L${edge(0.5)}L${end.x},${end.y}L${edge(-0.5)}L${edge(-0.21)}Q${control(-0.11)} ${a.x},${a.y}Z`;
  return {source, arrow: {grip, path, end, dx: x, dy: y}};
}
export function districtMarks(m: KoreaMapMark, q: DistrictView, render: (mark: KoreaMapMark) => GroupMark): Mark[] {
  const child = districtMap(m, q);
  const link = districtLink(m, q);
  const ink = m.stroke ?? "#222";
  const weight = q.frameWidth ?? (m.strokeWidth ?? 0.7) * 1.3;
  const val = <T>(value: T) => ({value});
  function frame(box: Frame, fill: string): Mark {
    return {
      type: "path",
      encode: {
        update: {
          x: val(box.x),
          y: val(box.y),
          path: val(localFrame(box)),
          fill: val(fill),
          stroke: val(ink),
          strokeWidth: val(weight),
        },
      },
    };
  }
  const out: Mark[] = [];
  if (q.sourceBoundaries && link && m.level !== "district") {
    const ids = koreaRegions(m)
      .filter((r) => r.id.startsWith(q.province))
      .flatMap((r) => regionMembers(m.level, r.id));
    const local = koreaLayout({
      type: "koreaMap",
      level: "district",
      province: q.province,
      include: ids,
      view: koreaLayout(m).view,
      x: 0,
      y: 0,
      width: m.width,
      height: m.height,
      detail: m.detail,
      islandMinKm2: m.islandMinKm2,
    });
    const d = local.paths.map((p) => p.d).join("");
    if (d)
      out.push({
        type: "path",
        encode: {
          update: {
            path: val(d),
            stroke: val(ink),
            fill: val("transparent"),
            strokeWidth: val((m.strokeWidth ?? 0.7) * 0.82),
          },
        },
      });
  }
  if (link?.source) out.push(frame(link.source, "transparent"));
  if (link?.arrow) out.push({type: "path", encode: {update: {path: val(link.arrow.path), fill: val(ink)}}});
  out.push(frame(q, "#ffffff"), render(child));
  return out;
}
