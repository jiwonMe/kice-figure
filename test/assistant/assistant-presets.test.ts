import test from "node:test";
import assert from "node:assert/strict";
import {rolldown} from "rolldown";
import {presets} from "../../src/assistant/native.js";
import {operationGuide} from "../../src/assistant/guide.js";
import {applyResult, parseResult, type PresetFactory} from "../../src/assistant/patch.js";
import {devicePieces, glassPieces} from "../../src/apparatus/piece-compose.js";
import {compileFigure, renderSVG, type FigureSpec} from "../../src/index.js";

/** Bundle the editor's actual TypeScript constructor for this Node test.
 * No model output is imported or executed. */
async function editorFactory() {
  const bundle = await rolldown({
    input: "editor/objects.ts",
    platform: "node",
    plugins: [
      {
        name: "reuse-compiled-figures",
        resolveId(id) {
          if (id.startsWith("../src/"))
            return {id: new URL("../" + id.replace(/\.js$/, "") + ".js", import.meta.url).href, external: true};
        },
      },
    ],
  });
  try {
    const {output} = await bundle.generate({format: "es"});
    const chunk = output[0];
    assert.equal(chunk.type, "chunk");
    assert.ok(chunk.imports.every((url) => url.startsWith(new URL("../../src/", import.meta.url).href)));
    const entry = await import("data:text/javascript;base64," + Buffer.from(chunk.code).toString("base64"));
    return entry.createObject;
  } finally {
    await bundle.close();
  }
}
test("all registered AI insertion recipes expand like the editor and produce printable figures", async (t) => {
  const createObject = await editorFactory();
  const keys = [...new Set([...Object.keys(presets), ...devicePieces, ...glassPieces])];
  const failures: string[] = [];
  t.diagnostic("Checking " + keys.length + " native preset commands on two page sizes.");
  for (const page of [
    {width: 660, height: 353},
    {width: 295, height: 176},
  ]) {
    const doc: FigureSpec = {figureVersion: 1, page, marks: []};
    const create: PresetFactory = (key, at, size) => createObject(key, size ?? page, 0, at);
    for (const key of keys) {
      try {
        const guide = operationGuide({doc, create, scope: {}, task: key, presets: [key]});
        const command = guide.split("\n").find((s) => s.startsWith(key + " → "));
        assert.ok(command, "No valid example");
        const result = applyResult(doc, parseResult(command.split(" → ")[1]), {}, new Map(), create);
        assert.deepEqual(result.doc.marks, [create(key)]);
        const next = guide.split("\n").find((s) => s.startsWith("Insert then customize"));
        if (next) {
          const patch = parseResult(next.slice(next.indexOf("{")));
          const customized = applyResult(doc, patch, {}, new Map(), create);
          assert.equal(patch.patch.length, 2);
          assert.notDeepEqual(customized.doc, result.doc);
          compileFigure(customized.doc);
        }
        const spec = compileFigure(result.doc);
        if (page.width === 660) {
          const svg = await renderSVG(spec);
          assert.ok(!/\b(?:NaN|Infinity)\b/.test(svg), "Non-finite coordinates");
          assert.match(svg, /<(?:path|text|line|rect|circle)\b/);
        }
      } catch (e) {
        failures.push(page.width + " " + key + ": " + (e instanceof Error ? e.message.slice(0, 120) : "unknown"));
      }
    }
  }
  assert.deepEqual(failures, []);
});
