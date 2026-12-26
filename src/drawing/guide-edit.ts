import type {DrawingGuideMark} from "./guide-types.js";
import type {DiagramGuide, DiagramPoint} from "../graphics/diagram-types.js";

export type GuideTool =
  | "arrow"
  | "doubleArrow"
  | "curveArrow"
  | "spring"
  | "waveLine"
  | "dimension"
  | "lengthArc"
  | "angle"
  | "formula"
  | "callout"
  | "textBox"
  | "leader"
  | "dashedLine";
export function guidePart(m: DrawingGuideMark, key: string) {
  if (key === "formula" && m.formula) return {kind: "formula", i: 0} as const;
  const match = /^(guides|angles):(\d+)$/.exec(key);
  if (!match) return;
  const kind = match[1] as "guides" | "angles",
    i = +match[2];
  if (m[kind]?.[i]) return {kind, i};
}
export function guideCount(m: DrawingGuideMark) {
  return Number(!!m.formula) + (m.guides?.length ?? 0) + (m.angles?.length ?? 0) + (m.annotations?.length ?? 0);
}
export function removeGuidePart(m: DrawingGuideMark, key: string) {
  const part = guidePart(m, key);
  if (!part || guideCount(m) < 2) return m;
  const next = {...m};
  if (part.kind === "formula") delete next.formula;
  else if (part.kind === "angles") next.angles = m.angles!.filter((_, i) => i !== part.i);
  else next.guides = m.guides!.filter((_, i) => i !== part.i);
  return next;
}
const r = (v: number) => Math.round(v * 1000) / 1000;
export function drawGuide(kind: GuideTool, x: number, y: number, dx: number, dy: number, unit = 1): DrawingGuideMark {
  const size = (v: number) => r(v * unit);
  const short = Math.hypot(dx, dy) < 3 * unit;
  const fs = size(18);
  const mark: DrawingGuideMark = {type: "drawingGuide", x, y, fontSize: fs, strokeWidth: size(1.2)};
  const from = {x: 0, y: 0};
  if (kind === "formula") return {...mark, formula: {text: "\\frac{a}{b}"}};
  if (kind === "leader")
    return {...mark, formula: {text: "설명", leader: true, dx: short ? size(84) : dx, dy: short ? size(-42) : dy}};
  if (kind === "callout" || kind === "textBox") {
    const width = short ? size(128) : Math.max(size(36), Math.abs(dx));
    const height = short ? size(52) : Math.max(size(25), Math.abs(dy));
    return {
      ...mark,
      x: short ? x : r(x + dx / 2),
      y: short ? y : r(y + dy / 2),
      annotations: [
        {
          ...from,
          text: kind === "callout" ? "설명" : "텍스트",
          fontSize: fs,
          box: {
            width,
            height,
            ...(kind === "callout" && {
              corner: r(Math.min(size(12), height / 3)),
              tail: {x: r(width * 0.24), y: r(height / 2 + size(30))},
            }),
          },
        },
      ],
    };
  }
  if (short) {
    dx = size(kind === "angle" ? 86 : 112);
    dy = kind === "angle" ? size(-64) : 0;
  }
  const to = {x: dx, y: dy};
  if (kind === "angle") {
    const len = Math.hypot(dx, dy);
    let a = {x: r(Math.sign(dx || 1) * len), y: 0};
    if (Math.abs(dy) < len * 0.05) a = {x: 0, y: -r(len)};
    return {...mark, angles: [{from: a, to, vertex: from, radius: r(len * 0.32), label: "auto"}]};
  }
  const g: DiagramGuide<DiagramPoint> = {from, to, strokeWidth: size(1.3)};
  if (kind === "dimension") {
    const vertical = Math.abs(dx) < Math.abs(dy);
    g.kind = "dimension";
    const angled = Math.min(Math.abs(dx), Math.abs(dy)) > Math.hypot(dx, dy) * 0.05234;
    g.axis = angled ? "aligned" : vertical ? "y" : "x";
    g.baseline = angled
      ? size(dx < 0 ? -27 : 27)
      : vertical
        ? r(Math.min(0, dx) - size(27))
        : r(Math.max(0, dy) + size(27));
    g.label = "*d*";
    g.dx = 0;
    g.dy = 0;
  } else if (kind === "lengthArc") {
    g.kind = "lengthArc";
    g.dash = [size(4), size(3)];
    g.strokeWidth = size(0.9);
    g.label = "*l*";
  } else if (kind === "spring" || kind === "waveLine") {
    g.kind = kind === "spring" ? "spring" : "wave";
    g.coils = kind === "spring" ? 7 : 4;
    g.radius = size(9);
    g.lead = kind === "spring" ? size(12) : 0;
  } else if (kind === "curveArrow") {
    g.kind = "arrow";
    g.bend = r(-Math.hypot(dx, dy) * 0.25);
  } else if (kind === "dashedLine") {
    g.kind = "line";
    g.dash = [size(5), size(4)];
  } else g.kind = kind === "doubleArrow" ? "double" : "arrow";
  return {...mark, guides: [g]};
}
export function makeGuide(x: number, y: number, unit = 1) {
  return drawGuide("dimension", x - 85 * unit, y - 14 * unit, 170 * unit, 0, unit);
}
