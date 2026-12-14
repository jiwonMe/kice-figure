import type {Solid, SectionKind} from "./types.js";

export const sectionPresets = {
  sectionSolid: "square",
  sectionTriangle: "equilateral",
  sectionSemicircle: "semicircle",
} as const;
export const sectionNames: Record<SectionKind, string> = {
  square: "정사각형",
  equilateral: "정삼각형",
  semicircle: "반원",
};
export type SectionPreset = keyof typeof sectionPresets;
export const sectionPresetIds = Object.keys(sectionPresets) as SectionPreset[];
export const isSectionPreset = (id: string): id is SectionPreset => Object.hasOwn(sectionPresets, id);

export function makeSection(id: SectionPreset, cx: number, cy: number, unit: number): Solid {
  const s = (v: number) => Number((v * unit).toFixed(4));
  const section = sectionPresets[id];
  const m: Solid = {
    type: "sectionSolid",
    section,
    name: sectionNames[section] + " 단면",
    x: cx - s(155),
    y: cy + s(35),
    expression: "sqrt(x+1)",
    start: 0.75,
    end: 2.5,
    curveMin: 0,
    curveMax: 3.1,
    slice: 0.46,
    k: 1,
    xScale: s(87),
    yScale: s(42),
    zScale: s(section === "semicircle" ? 104 : 54),
    xAngle: 8,
    yAngle: 53,
    xMin: -0.3,
    xMax: 3.76,
    yMin: -0.32,
    yMax: 2.02,
    strokeWidth: s(1.46),
    fontSize: s(18),
    startBefore: 0.54,
    startAfter: 0.83,
    endBefore: 0.54,
    endAfter: 0.95,
    tone: 0.15,
    sliceTone: 0.17,
    showSlice: true,
    showGuides: true,
    showAxes: true,
    dashedRear: true,
    offsets: {formulaLabel: {dx: 0, dy: s(-6)}, startLabel: {dx: s(7), dy: s(6)}, endLabel: {dx: s(4), dy: s(5)}},
  };
  return m;
}
