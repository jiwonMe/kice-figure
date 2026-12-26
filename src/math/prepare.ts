import { t } from "../i18n/index.js";
import type {FigureMark} from "../types.js";
import type {MathDiagramMark, MathScene} from "./types.js";
import {isInlineFormula, formulaMark} from "./inline.js";
import {sectionText, visibleRoles} from "./sections/labels.js";
import {loadMathScene} from "./math-runtime.js";

export const mathKey = ({width, dsl}: MathDiagramMark) => width + "\n" + dsl;
export type MathScenes = ReadonlyMap<string, MathScene>;

export function mathInputs(marks: FigureMark[]) {
  const needed = new Map<string, MathDiagramMark>();
  const formula = (v: unknown) => {
    if (!isInlineFormula(v)) return;
    const mark = formulaMark(v);
    needed.set(mathKey(mark), mark);
  };
  function visit(rows: FigureMark[]) {
    for (const m of rows) {
      if (m.type === "mathDiagram") needed.set(mathKey(m), m);
      else if (m.type === "sectionSolid") {
        for (const role of visibleRoles(m)) formula(sectionText(m, role));
      } else if (m.type === "table") {
        for (const row of m.rows ?? [])
          for (const cell of row.cells) formula(typeof cell === "object" && "text" in cell ? cell.text : cell);
      } else if (m.type === "probabilityKit" && ["card", "tile", "ball", "seat"].includes(m.kind)) {
        for (const q of m.items) formula(q.text);
      } else if (m.type === "group") visit(m.marks ?? []);
    }
  }
  visit(marks);
  return needed;
}

export async function prepareMath(marks: FigureMark[]): Promise<MathScenes> {
  const needed = mathInputs(marks);
  const result = new Map<string, MathScene>();
  for (const [key, m] of needed) result.set(key, await loadMathScene(m));
  return result;
}
export function preparedFormula(math?: MathScenes) {
  return math
    ? (raw: string) => {
        const key = mathKey(formulaMark(raw)),
          q = math.get(key);
        if (!q) throw Error(t('수식 조판을 기다리고 있습니다.'));
        return q;
      }
    : undefined;
}
