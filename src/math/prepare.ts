import type {FigureMark} from "../types.js";
import type {MathDiagramMark, MathScene} from "./types.js";
import {loadMathScene} from "./math-runtime.js";

export const mathKey = ({width, dsl}: MathDiagramMark) => width + "\n" + dsl;
export type MathScenes = ReadonlyMap<string, MathScene>;

export async function prepareMath(marks: FigureMark[]): Promise<MathScenes> {
  const needed = new Map<string, MathDiagramMark>();
  function visit(rows: FigureMark[]) {
    for (const m of rows) {
      if (m.type === "mathDiagram") needed.set(mathKey(m), m);
      else if (m.type === "group") visit(m.marks ?? []);
    }
  }
  visit(marks);
  const result = new Map<string, MathScene>();
  for (const [key, m] of needed) result.set(key, await loadMathScene(m));
  return result;
}
