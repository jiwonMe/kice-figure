import { t as tr } from "../i18n/index.js";
import {labelBox} from "../graphics/diagram-label.js";
import {radialPoint, signedTurn} from "../charts/radial-geometry.js";
import {pieLayout} from "./pie-geometry.js";
import type {PieStyle, PinPie} from "./pin-pie.js";

export type PiePart = "pie" | "pieRadius" | "pieHole" | "pieAngle" | "pieEdge" | "pieValue" | "pieKey";
export const pieTarget = (part: string) => part.startsWith("pie") && part !== "pieKey";
type Control = {
  part: Exclude<PiePart, "pieKey">;
  x: number;
  y: number;
  angle: number;
  width?: number;
  height?: number;
  tip?: number;
  title: string;
  hint: string;
  value: string;
  cursor: string;
};
const number = (n: number) => Number(n.toFixed(2));
export function pieControls(s: PieStyle, p: PinPie, at: {x: number; y: number}, z: number) {
  const {arcs, fs, mark, center, radius: r, hole} = pieLayout(s, p, at.x, at.y);
  const turn = p.start ?? 0;
  const add = (q: Control) => grips.push({...q, x: q.x + center.x, y: q.y + center.y});
  const grips: Control[] = [];
  add({
    x: 0,
    y: 0,
    angle: 0,
    width: r * 2,
    height: r * 2,
    part: "pie",
    title: tr("원그래프"),
    hint: tr("끌어서 지시선과 함께 이동 · Shift 축 고정 · 더블클릭해 가운데 문구"),
    value: p.center?.text.replace(/\n/g, " ") || tr("지점별 구성비"),
    cursor: "move",
  });
  for (const q of arcs) {
    if (!q.label?.text) continue;
    const box = labelBox(q.label, q.anchor, fs);
    add({
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      angle: 0,
      part: "pieValue",
      tip: q.index,
      title: tr("{0} 수치", s.series[q.index].text),
      hint: tr("문구 이동 · Shift 축 고정 · Alt 위치 초기화 · 더블클릭해 편집"),
      value: q.label.text.replace(/\n/g, " "),
      cursor: "move",
    });
  }
  const occupied = [turn];
  const unit = 1 / Math.max(0.01, z);
  // Collision tests use screen-size handles but print-size label boxes.
  // In particular, the smallest percentages usually sit at twelve o'clock.
  const busy = (pt: {x: number; y: number}, margin: number) =>
    grips.some((g) => {
      if (g.part === "pie") return false;
      const w = g.part === "pieValue" ? g.width! / 2 : 7 * unit;
      const h = g.part === "pieValue" ? g.height! / 2 : 7 * unit;
      return Math.abs(g.x - center.x - pt.x) < w + margin * unit && Math.abs(g.y - center.y - pt.y) < h + margin * unit;
    });
  for (const [j, q] of arcs.entries()) {
    if (j === 0) continue;
    const radius =
      [r, Math.max(r * 0.65, r - 14 * unit), r + 14 * unit, r + 28 * unit].find(
        (d) => !busy(radialPoint(d, q.begin), 7),
      ) ?? r;
    add({
      ...radialPoint(radius, q.begin),
      angle: q.begin,
      part: "pieEdge",
      tip: q.index,
      title: tr("{0} · {1} 경계", s.series[arcs[j - 1].index].text, s.series[q.index].text),
      hint: tr("양옆 비율만 조절 · 합계 유지 · Shift 5%p"),
      value: number(arcs[j - 1].share * 100) + "% · " + number(q.share * 100) + "%",
      cursor: "grab",
    });
    occupied.push(q.begin);
  }
  const gap = (a: number) => Math.min(...occupied.map((t) => Math.abs(signedTurn(a, t))));
  const corners = [135, 45, 225, 315];
  const clear = (a: number) => (gap(a) * r * Math.PI) / 180 >= 18 * unit && !busy(radialPoint(r, a), 9);
  const corner = corners.find(clear) ?? corners.find((a) => !busy(radialPoint(r + 24 * unit, a), 9)) ?? 135;
  const showAt = clear(corner) ? r : r + 24 * unit;
  add({
    ...radialPoint(showAt, corner),
    angle: corner,
    part: "pieRadius",
    title: tr("원그래프 반경"),
    hint: tr("바깥쪽으로 확대 · Shift 5씩"),
    value: number(r) + " px",
    cursor: corner % 180 === 135 ? "nwse-resize" : "nesw-resize",
  });
  if (hole > 0)
    add({
      ...radialPoint(r * hole, 90),
      angle: 90,
      part: "pieHole",
      width: 2 * r * hole,
      title: tr("공통 안쪽 비율"),
      hint: tr("전체 그래프의 안쪽 원 조절 · Shift 5%씩"),
      value: number(hole * 100) + "%",
      cursor: "ew-resize",
    });
  const orbit =
    [0, 18, -18, 32, -32, 50, -50, 85, -85, 135, -135]
      .map((d) => d + turn)
      .find((a) => !busy(radialPoint(r + 28 * unit, a), 10) && !busy(radialPoint(r + 11 * unit, a), 4)) ?? turn;
  add({
    ...radialPoint(r + 28 * unit, orbit),
    angle: orbit,
    part: "pieAngle",
    height: 22 * unit,
    title: tr("원그래프 회전"),
    hint: tr("부채꼴과 수치를 함께 회전 · Shift 15°씩"),
    value: number(turn) + "°",
    cursor: "grab",
  });
  return {grips, mark};
}
