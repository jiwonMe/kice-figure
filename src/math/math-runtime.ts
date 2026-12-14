import {renderMath, renderMathSync} from "./render.js";
import type {MathDiagramMark} from "./types.js";

/** Node/CLI compiler. The editor's Vite alias calls a worker and reads the
 * same scene representation without loading ClassGeo on the main thread. */
export const loadMathScene = async (m: MathDiagramMark) => (await renderMath(m)).scene;
export function mathScene(m: MathDiagramMark) {
  return renderMathSync(m).scene;
}
