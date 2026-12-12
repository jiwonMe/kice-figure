import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtemp, readFile, readdir, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {buildFigureSchema, schemaFile} from "../scripts/build-schema.js";
import {assertFigureSchema} from "../src/validate.js";

const document = (...marks: unknown[]) => ({figureVersion: 1, marks});
const interval = {
  type: "interval", from: {data: "values"}, orient: "vertical",
  band: [{scale: "categories", field: "name"}],
  extent: {scale: "count", from: {value: 0}, to: {field: "count"}}
};

test("the offline editor schema matches the installed Vega schema and validates all examples", async () => {
  const editorSchema = await readFile(schemaFile, "utf8");
  assert.deepEqual(JSON.parse(editorSchema), buildFigureSchema());
  const examples = new URL("../examples/", schemaFile);
  for (const directory of [examples, new URL("reference/", examples)]) {
    for (const file of (await readdir(directory)).filter(name => name.endsWith(".figure.json"))) {
      const figure = JSON.parse(await readFile(new URL(file, directory), "utf8"));
      assert.equal(assertFigureSchema(figure), figure);
      if (figure.$schema) assert.equal(new URL(figure.$schema, directory).href, schemaFile.href);
    }
  }
});

test("nested marks use the same extension, native Vega and anchor rules as the root", () => {
  const anchored = {type: "rect", anchor: {mark: "bar", at: "center", alignX: "end"}};
  const group = {type: "group", plot: {left: 23}, marks: [interval, anchored, {type: "line"}]};
  assertFigureSchema(document(group));
  assert.throws(() => assertFigureSchema(document({...group, marks: [{...interval, band: []}]})),
    /marks\[0\]\.marks\[0\]\.band/);
  assert.throws(() => assertFigureSchema(document({...group, marks: [{...anchored, type: "text"}]})),
    /\.anchor\.alignX/);
  const paper = {type: "rect", anchor: {mark: "label", at: "bounds", padding: {top: -1, left: 2}}};
  assertFigureSchema(document(paper));
  assert.throws(() => assertFigureSchema(document({...paper, encode: {update: {xc: {value: 20}}}})), /encode\.update\.xc/);
  assert.throws(() => assertFigureSchema(document({...paper, type: "text"})), /\.anchor\.at/);
  assert.throws(() => assertFigureSchema(document({...group, page: {width: 60, height: 30}})), /\.page/);
  assert.throws(() => assertFigureSchema(document({...group, marks: [{type: "group", marks: {}}]})),
    /marks\[0\]\.marks\[0\]\.marks/);
  assert.throws(() => assertFigureSchema(document({type: "text", encode: {update: {fontSize: {value: {}}}}})),
    /fontSize/);
});

test("authoring constraints identify the field before Vega parsing", () => {
  const zeroBased = {type: "interval", band: interval.band, extent: {scale: "count", to: {field: "n"}}};
  assertFigureSchema({...document(zeroBased), scales: [{name: "slot", type: "band", range: {band: "categories"}}]});
  assert.throws(() => assertFigureSchema({...document(), scales: [{name: "slot", type: "band", range: {band: ""}}]}), /range/);
  assert.throws(() => assertFigureSchema({...document(), page: {width: 20, height: 0}}), /page\.height/);
  assert.throws(() => assertFigureSchema({...document(), page: {width: 20, height: 10}, width: 20}), /width/);
  assert.throws(() => assertFigureSchema({...document(), typography: {preset: "kice-print", subscript: {size: 0}}}), /subscript\.size/);
  assertFigureSchema({...document(), typography: {preset: "kice-print", numberFont: "Latin Modern Math"}});
  assertFigureSchema({...document(), typography: {preset: "kice-print", numberFont: {font: "kice:serif", metrics: "print"}}});
  assert.throws(() => assertFigureSchema({...document(), typography: {preset: "kice-print", numberFont: {font: "kice:serif"}}}), /numberFont/);
  assert.throws(() => assertFigureSchema({...document(), typography: {preset: "kice-print", numberFont: {font: "kice:serif", metrics: "tight"}}}), /metrics/);
  assert.throws(() => assertFigureSchema({...document(), typography: {preset: "kice-print", numberFont: " "}}), /numberFont/);
  assert.throws(() => assertFigureSchema(document({...interval, encode: {enter: {x: {value: 5}}}})), /encode\.enter\.x/);
  const located = (x: unknown) => document({type: "rule", encode: {update: {x}}});
  assertFigureSchema(located({plot: "left", offset: 3}));
  assert.throws(() => assertFigureSchema(located({plot: "lef", offset: 3})), /\.x\.plot/);
  assert.throws(() => assertFigureSchema(located([{test: "true", plot: "left", offset: 3}])), /\.x/);
  assertFigureSchema(document({type: "swatchLegend", fillScale: "ink", x: 0, y: 0}));
  assert.throws(() => assertFigureSchema(document({type: "hatch", targets: ["a", "a"]})), /targets/);
  assert.throws(() => assertFigureSchema(document({type: "hatch", targets: ["a"], phase: {field: ""}})), /phase\.field/);
  assert.throws(() => assertFigureSchema(document({type: "axisBreak", start: 0, end: 10, at: 2, cycles: -1})), /cycles/);
  assert.throws(() => assertFigureSchema(document({type: "arrowhead", x: 20, y: 3, direction: "horizontal"})), /direction/);
  assert.throws(() => assertFigureSchema(document({type: "verticalText", text: "속도", x: 2, y: 10,
    suffix: {text: "(m/s)", gap: -1}})), /suffix\.gap/);
  assert.throws(() => assertFigureSchema(document({type: "swatchLegend", from: {data: "d"}, field: "c",
    fillScale: "f", x: 0, y: 0, symbol: {height: -2}})), /symbol\.height/);
  const guide = {type: "plotGuide", orient: "bottom", part: "ticks", scale: "x", step: 2};
  assertFigureSchema(document(guide));
  assertFigureSchema(document({...guide, excludeEndpoint: "min"}));
  assert.throws(() => assertFigureSchema(document({...guide, excludeEndpoint: "zero"})), /excludeEndpoint/);
  assert.throws(() => assertFigureSchema(document({type: "plotGuide", orient: "bottom", part: "ticks",
    scale: "x", values: [2, 4], excludeEndpoint: "max"})), /marks\[0\]/);
  assertFigureSchema(document({...guide, style: ["ticks"], encode: {update: {
    strokeWidth: {value: 1}, stroke: {value: "#444"}
  }}}));
  assert.throws(() => assertFigureSchema(document({...guide, values: [1]})), /marks\[0\]/);
  assert.throws(() => assertFigureSchema(document({...guide, values: "domain"})), /marks\[0\]/);
  assert.throws(() => assertFigureSchema(document({type: "swatchLegend", from: {data: "items"},
    fillScale: "color", x: 0, y: 0})), /field/);
});

test("CLI validate checks registered native mark names and Vega data references", async t => {
  const dir = await mkdtemp(join(tmpdir(), "kice-schema-"));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const file = join(dir, "figure.json");
  const cli = fileURLToPath(new URL("../cli/figure.js", import.meta.url));
  async function run(marks: unknown[], options: string[] = []) {
    await writeFile(file, JSON.stringify(document({type: "group", marks})));
    return spawnSync(process.execPath, [...options, cli, "validate", file], {encoding: "utf8"});
  }
  assert.equal((await run([{type: "rule"}])).status, 0);
  const typo = await run([{type: "rul"}]);
  assert.equal(typo.status, 1);
  assert.ok(typo.stderr.includes(file));
  assert.match(typo.stderr, /marks\[0\]\.marks\[0\]\.type.*unregistered.*rul/);
  const reference = await run([{type: "rule", from: {data: "missing-table"}}]);
  assert.equal(reference.status, 1);
  assert.match(reference.stderr, /Undefined data set name.*missing-table/);
  const scale = await run([{type: "plotGuide", part: "labels", orient: "left", scale: "missing-scale", step: 1}]);
  assert.equal(scale.status, 1);
  assert.match(scale.stderr, /marks\[0\]\.marks\[0\]\.scale/);

  // The registry can be extended by the application before loading the CLI.
  const plugin = join(dir, "register.mjs");
  await writeFile(plugin, 'import {Marks} from ' + JSON.stringify(import.meta.resolve("vega")) +
    ';\nMarks.customRule = Marks.rule;\n');
  assert.equal((await run([{type: "customRule"}], ["--import", plugin])).status, 0);
});

test("CLI render keeps editable text by default and accepts a portable SVG destination", async t => {
  const dir = await mkdtemp(join(tmpdir(), "kice-svg-"));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const input = join(dir, "figure.json"), output = join(dir, "figure.svg");
  const cli = fileURLToPath(new URL("../cli/figure.js", import.meta.url));
  const render = (...args: string[]) => spawnSync(process.execPath, [cli, "render", ...args], {encoding: "utf8"});
  await writeFile(input, JSON.stringify(document({type: "text", encode: {update: {text: {value: "2024"}}}})));
  const editable = render(input);
  assert.equal(editable.status, 0, editable.stderr);
  assert.match(editable.stdout, /<text\b[^>]*>2024</);
  const missingOption = render("--fonts", dir, input, output);
  assert.equal(missingOption.status, 1);
  assert.match(missingOption.stderr, /--fonts requires --portable/);

  // A figure with no labels can be exported on CI hosts with no fonts installed.
  await writeFile(input, JSON.stringify({...document({type: "rule"}), page: {width: 30, height: 20}}));
  const portable = render(input, "--portable", output);
  assert.equal(portable.status, 0, portable.stderr);
  assert.equal(portable.stdout, "");
  assert.match(await readFile(output, "utf8"), /<svg\b/);
  assert.equal(render("--portable", input, input).status, 1);
});
