// Build one small path bank for formulas used by the public catalogue.
// A new request contains only the expression that ClassGeo could not lay
// out locally. This script is explicitly invoked, never part of a build.
import {readFileSync, writeFileSync} from "node:fs";
import {setDefaultAutoSelectFamilyAttemptTimeout} from "node:net";
import {resolve} from "node:path";
import {checkSuneungDsl, exportSvgFromString, MissingFormula, registerPrintFormula} from "#kicedraw-engine";
import {mathInventory} from "../math-references.js";
import {mathLibrary} from "../../src/math/library.js";
import {engineInput, readSource, unquote} from "../../src/math/source.js";
import {mathInputs} from "../../src/math/prepare.js";
import {resolveRelations} from "../../src/math/relations/solve.js";
import type {MathDiagramMark} from "../../src/math/types.js";
import type {FigureSpec} from "../../src/types.js";
type Formula = {viewBox: string; ink: ([number] | [number, string, string])[]};
type Bank = {paths: string[]; formulas: Record<string, Formula>};
const file = resolve("src/math/print/upmath.json");
const bank: Bank = JSON.parse(readFileSync(file, "utf8"));

function include(formula: string, svg: string) {
  const {viewBox, body} = registerPrintFormula(formula, svg);
  const ink: Formula["ink"] = [];
  const unparsed = body.replace(
    /<path (?:transform="translate\(([^ ]+) ([^)]+)\)" )?d="([^"]+)"\/>/g,
    (_match, x: string | undefined, y: string, d: string) => {
      let i = bank.paths.indexOf(d);
      if (i === -1) i = bank.paths.push(d) - 1;
      ink.push(x == null ? [i] : [i, x, y]);
      return "";
    },
  );
  if (unparsed || !ink.length) throw Error("Review the new print geometry for " + formula);
  Object.defineProperty(bank.formulas, formula, {value: {viewBox, ink}, enumerable: true, configurable: true});
}
function serialize() {
  const lines = (rows: string[]) => rows.join(",\n    ");
  return (
    '{\n  "paths": [\n    ' +
    lines(bank.paths.map((d) => JSON.stringify(d))) +
    '\n  ],\n  "formulas": {\n    ' +
    lines(
      Object.keys(bank.formulas)
        .sort()
        .map((f) => JSON.stringify(f) + ": " + JSON.stringify(bank.formulas[f])),
    ) +
    "\n  }\n}\n"
  );
}

async function ensureMark(m: MathDiagramMark) {
  const source = resolveRelations(readSource(m.dsl));
  if (unquote(source.meta.get("mathRenderer")?.value) === "mathjax") return;
  const {dsl} = engineInput(source, "upmath");
  const options = {
    printPreset: "suneung",
    outputWidthMm: source.mm,
    includeBackground: false,
    hatchAsLines: true,
  } as const;
  for (;;) {
    try {
      const report = checkSuneungDsl(dsl, options);
      if (!report.ok) throw Error(report.errors[0].message);
      if (source.rows.length || source.meta.has("axes")) exportSvgFromString(dsl, options);
      return;
    } catch (e) {
      if (!(e instanceof MissingFormula)) throw e;
      const formula = e.formula;
      if (Object.hasOwn(bank.formulas, formula)) throw Error("Formula was not installed: " + formula);
      const response = await fetch("https://i.upmath.me/svg/" + encodeURIComponent(formula), {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw Error("Upmath HTTP " + response.status);
      include(formula, await response.text());
    }
  }
}
setDefaultAutoSelectFamilyAttemptTimeout(3500);
const before = Object.keys(bank.formulas).length;
for (const {id} of mathInventory(".")) {
  const doc: FigureSpec = JSON.parse(readFileSync("examples/reference/" + id + ".figure.json", "utf8"));
  for (const m of mathInputs(doc.marks ?? []).values()) await ensureMark(m);
}
for (const {code, dsl} of mathLibrary) await ensureMark({type: "mathDiagram", name: code, x: 0, y: 0, width: 709, dsl});
const count = Object.keys(bank.formulas).length;
if (before !== count) writeFileSync(file, serialize());
console.log("Upmath · 수식 " + count + "개, 새 수식 " + (count - before) + "개, 글자 윤곽 " + bank.paths.length + "개");
