import {writeFileSync, mkdirSync, readFileSync} from "node:fs";
import {resolve} from "node:path";
import {mathLibrary} from "../../src/math/library.js";
import {renderMathSync} from "../../src/math/render.js";
import type {MathDiagramMark} from "../../src/math/types.js";
import {assertFigureSchema} from "../../src/validate.js";
import {readSource} from "../../src/math/source.js";

// Canned examples use the current mm and page dimensions at 300dpi. Only
// the frame ratio is needed here, so no network is required for generation.
function save(path: string, text: string) {
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8") !== text) throw Error(path + " changed, run npm run math:examples");
  } else writeFileSync(path, text);
}
let n = 0;
for (const q of mathLibrary) {
  if ((q.category === "catalogue" && !q.interactive) || q.code === "mathBlank") continue;
  const dir = resolve("examples/math", q.category === "exam" ? "reproductions" : q.category);
  if (!process.argv.includes("--check")) mkdirSync(dir, {recursive: true});
  const prefix = resolve(dir, q.code);
  const width = Math.round((readSource(q.dsl).mm * 300) / 25.4);
  const mark: MathDiagramMark = {type: "mathDiagram", name: q.code, x: 0, y: 0, width, dsl: q.dsl};
  const {scene} = renderMathSync(mark);
  const document = assertFigureSchema({
    figureVersion: 1,
    page: {width, height: Math.round(scene.height)},
    background: "white",
    marks: [mark],
  });
  if (q.interactive) {
    if (readFileSync(prefix + ".kicedraw", "utf8") !== q.dsl + "\n")
      throw Error(q.code + " has local edits, run node scripts/math/import-library.mjs then rebuild");
  } else save(prefix + ".kicedraw", q.dsl + "\n");
  save(prefix + ".figure.json", JSON.stringify(document, null, 2) + "\n");
  n++;
}
console.log(n + " printable math examples.");
