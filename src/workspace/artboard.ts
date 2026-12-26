import { t } from "../i18n/index.js";
import {layerMotion, unionBounds, type LayerBounds, type LayerBox, type LayerMove} from "./layer-geometry.js";
import type {Change} from "./figure-path.js";
import type {FigureSpec} from "../types.js";

export type Page = {width: number; height: number};
export const edges = {
  n: "위쪽",
  s: "아래쪽",
  w: "왼쪽",
  e: "오른쪽",
  nw: "왼쪽 위",
  ne: "오른쪽 위",
  sw: "왼쪽 아래",
  se: "오른쪽 아래",
};
export type PageEdge = keyof typeof edges;
const round = (n: number) => {
  const value = Math.round(n * 1000) / 1000;
  return value === 0 ? 0 : value;
};

/** A page resize only changes the print area. A move of the top or left edge
 * needs the inverse translation of every root, including any hidden layers. */
export function pageMotion(doc: FigureSpec): LayerMove | undefined {
  if (!doc.marks?.length) return () => [];
  if (doc.layout || doc.plot || doc.axes?.length || doc.legends?.length || doc.title || doc.projections?.length) return;
  return layerMotion(
    doc,
    doc.marks.map((_, i) => String(i)),
  );
}
export function printPage(doc: FigureSpec) {
  return !!doc.page && (!doc.autosize || doc.autosize === "none") && !doc.padding;
}
export function stretchPage(
  page: Page,
  edge: PageEdge,
  dx: number,
  dy: number,
  ratio = false,
  center = false,
  free = false,
): LayerBox {
  const {width, height} = page;
  const ax = edge.includes("w") ? -1 : edge.includes("e") ? 1 : 0;
  const ay = edge.includes("n") ? -1 : edge.includes("s") ? 1 : 0;
  const k = center ? 2 : 1;
  const snap = (v: number) => Math.max(1, free ? round(v) : Math.round(v));
  let w = ax ? snap(width + dx * ax * k) : width,
    h = ay ? snap(height + dy * ay * k) : height;
  if (ratio) {
    const x = w / width,
      y = h / height;
    const scale = Math.max(1 / width, 1 / height, !ay || (ax && Math.abs(x - 1) >= Math.abs(y - 1)) ? x : y);
    w = round(width * scale);
    h = round(height * scale);
  }
  return {
    x: round((width - w) * (center || !ax ? 0.5 : ax < 0 ? 1 : 0)),
    y: round((height - h) * (center || !ay ? 0.5 : ay < 0 ? 1 : 0)),
    w,
    h,
  };
}
export function pageChanges(page: Page, box: LayerBox, move?: LayerMove): Change[] {
  if (!Number.isFinite(box.w + box.h + box.x + box.y) || box.w <= 0 || box.h <= 0)
    throw Error(t('아트보드 크기를 확인하세요.'));
  if ((box.x || box.y) && !move)
    throw Error(
      t('좌표가 자동으로 정해지는 요소가 있어 왼쪽·위쪽 여백은 옮길 수 없습니다. 오른쪽이나 아래쪽으로 늘려 주세요.'),
    );
  const out: Change[] = box.x || box.y ? move!(-box.x, -box.y) : [];
  if (box.w !== page.width) out.push([["page", "width"], box.w]);
  if (box.h !== page.height) out.push([["page", "height"], box.h]);
  return out;
}
export function contentBox(bounds: LayerBounds, margin = 0): LayerBox | undefined {
  const roots: LayerBox[] = [];
  for (const [id, box] of bounds) if (!id.includes(".")) roots.push(box);
  if (!roots.length) return;
  const b = unionBounds(roots);
  const x = Math.floor(round(b.x - margin)),
    y = Math.floor(round(b.y - margin));
  return {
    x,
    y,
    w: Math.max(1, Math.ceil(round(b.x + b.w + margin)) - x),
    h: Math.max(1, Math.ceil(round(b.y + b.h + margin)) - y),
  };
}
export function fitPage(doc: FigureSpec, bounds: LayerBounds, margin: number, extend = false): Change[] {
  if (!printPage(doc) || !doc.page) throw Error(t('고정 크기 아트보드에서 여백을 맞출 수 있습니다.'));
  const b = contentBox(bounds, Math.max(0, margin));
  if (!b) throw Error(t('표시된 레이어가 없습니다.'));
  const page = doc.page;
  const x = Math.min(0, b.x),
    y = Math.min(0, b.y);
  const final = extend ? {x, y, w: Math.max(page.width, b.x + b.w) - x, h: Math.max(page.height, b.y + b.h) - y} : b;
  return pageChanges(page, final, pageMotion(doc));
}
