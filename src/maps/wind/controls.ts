import {windLayout} from "./geometry.js";
import type {WindRose, WindStyle} from "./model.js";
import type {DiagramPoint as Point} from "../../graphics/diagram-types.js";
import {radialPoint} from "../../charts/radial-geometry.js";
import {windTotal} from "./edit.js";
import {sizeAngle, zeroAngle, type WindPart} from "./drag.js";

export function windControls(s: WindStyle, p: WindRose, at: Point, zoom: number) {
  const g = windLayout(s, p, at);
  const grips: (Point & {
    part: WindPart;
    title: string;
    hint: string;
    value: string;
    angle: number;
    cursor: string;
    tip?: number;
    size?: number;
    stem?: number;
  })[] = [];
  function add(radius: number, angle: number, grip: Omit<(typeof grips)[number], "x" | "y" | "angle">) {
    const pos = radialPoint(radius, angle);
    grips.push({...grip, x: g.x + pos.x, y: g.y + pos.y, angle});
  }
  add(0, 0, {
    part: "wind",
    title: "풍향도",
    hint: "위치만 이동 · Shift 축 고정 · Alt 관측소에 맞추기",
    value: g.samples.length + "방위 · 합계 " + Number(windTotal(p).toFixed(2)) + "%",
    cursor: "move",
    size: g.r * 2,
  });
  add(g.r + 11 / zoom, sizeAngle, {
    part: "windRadius",
    title: "풍향도 반경",
    hint: "끌어 크기 조절 · Alt 모든 관측소 통일",
    value: String(g.r),
    cursor: "nwse-resize",
    stem: 11,
  });
  if (g.inner * zoom >= 18)
    add(g.inner, zeroAngle, {
      part: "windZero",
      title: "0% 기준원",
      hint: "공통 중심 공백 조절 · Shift 5%씩",
      value: Math.round((g.inner / g.r) * 100) + "%",
      cursor: "nwse-resize",
    });
  for (const q of g.samples) {
    // Spread dense controls along their own rays, leaving the printed
    // observation untouched. Deltas are measured from pointerdown.
    const d = Math.max(q.r, 8.8 / Math.sin(Math.PI / g.samples.length) / zoom);
    const sector = Math.round(q.angle / 45) % 4;
    add(d, q.angle, {
      part: "windValue",
      title: q.name + "풍",
      value: q.value + "%",
      hint: "드래그 · Shift 1%씩 · Alt 합계 유지 · 더블클릭 입력",
      tip: q.i,
      cursor: ["ns", "nesw", "ew", "nwse"][sector] + "-resize",
      stem: (d - q.r) * zoom,
    });
  }
  return {g, grips};
}
