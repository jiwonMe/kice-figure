import { t as tr } from "../../i18n/index.js";
import {withTextOrigin} from "../../print/text-source.js";
import type {IsolineMapMark} from "../../earth/isoline/types.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {type GridDot, type GridMapMark as Grid, maxGridSide, maxPanels, maxGridDots} from "./types.js";

function verify(m: Grid) {
  if (![m.columns, m.rows].every((v) => Number.isInteger(v) && v > 0 && v <= maxGridSide))
    throw Error(tr('격자 크기는 1~{0}칸입니다.', maxGridSide));
  if (!m.panels.length || m.panels.length > maxPanels) throw Error(tr('비교 지도는 1~{0}장입니다.', maxPanels));
  if (
    m.road &&
    (!Number.isInteger(m.road.at) || m.road.at < 1 || m.road.at >= (m.road.axis === "x" ? m.columns : m.rows))
  )
    throw Error(tr('도로는 지도 안의 두 칸 사이에 놓으세요.'));
  if (m.scale?.panel != null && !m.panels[m.scale.panel]) throw Error(tr('축척을 놓을 지도가 없습니다.'));
  function check(points: GridDot[] | undefined, name: string) {
    if (!points) return;
    if (points.length > maxGridDots || points.some((q) => !(q.c >= 0 && q.c <= m.columns && q.r >= 0 && q.r <= m.rows)))
      throw Error(tr('{0}의 점 개수나 위치가 격자 범위를 벗어납니다.', name));
  }
  check(m.targets, "공통 기준점");
  for (const [i, t] of m.panels.entries()) {
    const name = i + 1 + "번 지도";
    for (const table of [t.values, t.fills])
      if (table && (table.length > m.rows || table.some((r) => r.length > m.columns)))
        throw Error(tr('{0}의 자료가 {1}행 {2}열을 넘습니다.', name, m.rows, m.columns));
    check(t.dots, name);
  }
}

// A road has physical width but no data cells. Its centre represents the shared boundary.
function axis(count: number, pitch: number, at?: number, extra = 0) {
  const width = at == null ? 0 : extra;
  const size = count * pitch + width;
  const start = (i: number) => i * pitch + (at != null && i >= at ? width : 0);
  const position = (v: number) => v * pitch + (at === undefined || v < at ? 0 : v > at ? width : width / 2);
  const read = (x: number) => {
    const edge = at === undefined ? Infinity : at * pitch;
    return (x - Math.min(width, Math.max(0, x - edge))) / pitch;
  };
  return {count, pitch, at, width, size, start, position, read};
}

export function gridLayout(m: Grid) {
  verify(m);
  const w = m.cellWidth,
    h = m.cellHeight ?? w,
    unit = Math.min(w, h);
  const sw = m.strokeWidth ?? 1,
    gw = m.gridWidth ?? sw * 0.78,
    fs = m.fontSize ?? unit * 0.52;
  const roadWidth = m.road?.width ?? unit * 0.18;
  const X = axis(m.columns, w, m.road?.axis === "x" ? m.road.at : undefined, roadWidth);
  const Y = axis(m.rows, h, m.road?.axis === "y" ? m.road.at : undefined, roadWidth);
  const gap = m.gap ?? unit * 0.88,
    height = Y.size;
  let width = 0;
  const titleSize = m.titleSize ?? fs,
    titleGap = m.titleGap ?? titleSize * 0.96,
    unitSize = m.unitSize ?? titleSize * 0.76;
  const keySize = m.keySize ?? fs * 0.91,
    dot = m.dotRadius ?? unit * 0.085,
    target = m.targetRadius ?? unit * 0.15;
  const spacing = m.hatchSpacing ?? unit * 0.18;
  const at = ({c, r}: GridDot) => ({x: X.position(c), y: Y.position(r)});
  const cell = (c: number, r: number) => ({x: X.start(c) + w / 2, y: Y.start(r) + h / 2});
  const read = ({x, y}: Point) => ({c: X.read(x), r: Y.read(y)});
  const vector = (p: Point) => ({x: p.x * w, y: p.y * h});
  const panels = m.panels.map((panel, i) => {
    const before = i ? (panel.gap ?? gap) : 0;
    const x = width + before;
    width = x + X.size;
    const field: IsolineMapMark | undefined = panel.contours?.length
      ? {
          type: "isolineMap",
          x,
          y: 0,
          width: X.size,
          height: Y.size,
          frameWidth: 0,
          fontSize: fs * 0.91,
          strokeWidth: sw * 1.35,
          lines: panel.contours.map((line) =>
            withTextOrigin(line, {
              ...line,
              knots: line.knots.map((k) => ({
                ...k,
                ...at({c: k.x, r: k.y}),
                ...(k.in && {in: vector(k.in)}),
                ...(k.out && {out: vector(k.out)}),
              })),
            }),
          ),
        }
      : undefined;
    const keyX = x + (panel.keyX ?? 0),
      keyY = height + (panel.keyGap ?? keySize * 1.04);
    return {panel, x, before, field, keyX, keyY};
  });
  const keyBottom = panels.reduce((bottom, {panel, keyY}) => {
    const count = panel.key?.length ?? 0;
    return count ? Math.max(bottom, keyY + ((count - 1) * 1.25 + 0.5) * keySize) : bottom;
  }, height);
  const legendGap = m.legendGap ?? keySize * 0.9,
    legendY = keyBottom + legendGap;
  const scale =
    m.scale &&
    (() => {
      const right = m.scale.side === "right";
      const index = m.scale.panel ?? (right ? panels.length - 1 : 0);
      const dir = right ? 1 : -1;
      const edge = panels[index].x + (right ? X.size : 0);
      const offset = m.scale.offset ?? unit * 0.24;
      const size = m.scale.fontSize ?? fs * 0.85;
      return {
        index,
        dir,
        offset,
        size,
        x: edge + dir * offset,
        y: height + offset,
        xm: edge - (dir * w) / 2,
        ym: height - h / 2,
      };
    })();
  return {
    X,
    Y,
    sw,
    gw,
    fs,
    w,
    h,
    unit,
    gap,
    width,
    height,
    titleSize,
    titleGap,
    unitSize,
    keySize,
    dot,
    target,
    spacing,
    at,
    read,
    cell,
    panels,
    legendY,
    legendGap,
    scale,
    roadWidth,
  };
}
export type GridLayout = ReturnType<typeof gridLayout>;
