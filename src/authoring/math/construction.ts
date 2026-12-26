import { t as tr } from "../../i18n/index.js";
import {pointLabel, type directions} from "../../math/source.js";
import {ensure, shortText, optional} from "../fields.js";
import {clean, type Panel} from "../model.js";

type Position = (typeof directions)[number];
type Line = string | false | undefined;
type Frame = [number, number, number, number];
type Sheet = {
  name: string;
  frame: Frame;
  objects: Line[];
  notes: Line[];
  declarations?: Line[];
  checks: string[];
  warnings?: string[];
  mm?: number;
};

/** The page translation never changes construction coordinates. Physical
 * scale controls labels and right-angle marks in every panel, even in a grid. */
export function sheet({name, frame, objects, notes, declarations = [], checks, warnings, mm = 60}: Sheet): Panel {
  const [x, y, w, h] = frame.map(clean);
  ensure(
    w > 0 && h > 0 && h / w <= 2.4 && w / h <= 4.5,
    tr('그림이 너무 길거나 납작합니다. 조건과 인쇄 비율을 확인하세요.'),
  );
  const dsl = [
    '@version: "1.1.0"',
    "@printWidthMm: " + mm,
    `@frame: x=${x}, y=${y}, width=${w}, height=${h}`,
    ...declarations,
    ...objects,
    "---annotations---",
    ...notes,
  ]
    .filter(Boolean)
    .join("\n");
  const width = mm * 5.9,
    height = clean((width * h) / w);
  return {width, height, marks: [{type: "mathDiagram", name, x: 0, y: 0, width, dsl}], checks, warnings};
}
export function frame(minX: number, minY: number, maxX: number, maxY: number, pad = 0.142): Frame {
  const space = Math.max(maxX - minX, maxY - minY) * pad;
  return [minX - space, minY - space, maxX - minX + 2 * space, maxY - minY + 2 * space];
}
export const letters = (label: string, sample: string) =>
  optional(shortText(label, sample, sample.length, sample.length));
export function distinct(raw: string) {
  const upper = raw.toUpperCase();
  ensure(/^[A-Za-z]+$/.test(raw) && new Set(upper).size === raw.length, tr('점 이름은 서로 다른 영문자로 붙여 주세요.'));
  return upper.split("");
}
export const letValue = (k: string, n: number) => "@let: " + k + " = " + n;
export function label(id: string, where: Position, letter = id, size = 0, gap?: number) {
  return tag(
    id,
    `label="${pointLabel(letter)}", labelPosition="${where}", pointSize=${size}` +
      (gap ? ", labelDistance=" + gap : ""),
  );
}
export function tag(id: string, fields: string) {
  return `ann_${id}: Annotation(${id}, visible=true, ${fields})`;
}
export const invisible = (id: string) => `ann_${id}: Annotation(${id}, visible=false)`;
export const dash = (id: string) => tag(id, "lineDash=[4,3]");
export const right = (a: string, o: string, b: string, radius = 18) =>
  `right_${o}: AngleAnnotation(${a}, ${o}, ${b}, visible=true, markKind="right", radius=${radius})`;
export const shade = (id: string, x: number | string, y: number | string, paths: string, hatch = false) =>
  `${id}: FillRegion(seedX=${x}, seedY=${y}, boundaries="${paths}", visible=true, fillColor=0, ` +
  (hatch ? 'fillOpacity=1, pattern="hatch")' : "fillOpacity=0.16)");
export const segment = (a: string, b: string) => `${a + b}: Segment(${a} -> ${b})`;
export function valueLabel(id: string, text: string, where: Position) {
  const display = text.startsWith("${") ? text : "$" + text + "$";
  return tag(id, `label="${display}", labelPosition="${where}", pointSize=0`);
}
// Keep a real chord for later snaps and fill boundaries. Printing a shorter
// dependent segment keeps the ink out of hollow endpoints and right angles.
export function printedGuide(start: string, end: string, skip: number) {
  const base = start + end;
  const t = clean(Math.min(0.38, Math.max(0.001, skip)));
  return {
    objects: [
      segment(start, end),
      "U: PointOnPath(" + base + ", t=" + t + ")",
      "V: PointOnPath(" + base + ", t=" + clean(1 - t) + ")",
      segment("U", "V"),
    ],
    notes: [tag(base, "opacity=0"), tag("U", "pointSize=0"), tag("V", "pointSize=0"), dash("UV")],
  };
}
